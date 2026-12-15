
import { useState, useEffect } from "react";
import {
  Activity,
  Server,
  FileText,
  AlertTriangle,
  CheckCircle,
  Clock,
  Bell,
  Search,
  Filter,
  X,
  BarChart3
} from "lucide-react";

import Sidebar from "./components/Sidebar";
import { apiGet } from "./services/api";
import "./App.css";

function App() {
  const [activePage, setActivePage] = useState("Overview");

  const [summary, setSummary] = useState(null);
  const [faultEvents, setFaultEvents] = useState([]);
  const [services, setServices] = useState([]);
  const [logs, setLogs] = useState([]);

  const [loading, setLoading] = useState(true);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsError, setLogsError] = useState("");
  const [error, setError] = useState("");

  // Alert management states
  const [resolvingId, setResolvingId] = useState(null);
  const [alertMessage, setAlertMessage] = useState("");
  const [alertMessageType, setAlertMessageType] = useState("");

  // Log filtering states
  const [logSearch, setLogSearch] = useState("");
  const [logLevel, setLogLevel] = useState("ALL");
  const [logService, setLogService] = useState("ALL");
  const [dateRange, setDateRange] = useState("7");

  // Fault event filters
  const [severityFilter, setSeverityFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Fetch dashboard data and refresh every 15 seconds
  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const [summaryData, eventsData, servicesData] =
          await Promise.all([
            apiGet("/api/dashboard/summary"),
            apiGet("/api/fault-events"),
            apiGet("/api/services")
          ]);

        setSummary(summaryData);

        setFaultEvents(
          Array.isArray(eventsData)
            ? eventsData
            : eventsData ? [eventsData] : []
        );

        setServices(
          Array.isArray(servicesData)
            ? servicesData
            : servicesData ? [servicesData] : []
        );

        setError("");
      } catch (err) {
        setError("Unable to refresh dashboard data.");
        console.error("Dashboard API Error:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();

    const refreshInterval = setInterval(
      fetchDashboardData,
      15000
    );

    return () => clearInterval(refreshInterval);
  }, []);

  // Fetch logs on Overview and Logs pages
  useEffect(() => {
    if (activePage !== "Logs" && activePage !== "Overview") {
      return;
    }

    const fetchLogs = async () => {
      setLogsLoading(true);
      setLogsError("");

      try {
        const data = await apiGet("/api/logs");

        const logList = Array.isArray(data)
          ? data
          : Array.isArray(data?.value)
            ? data.value
            : Array.isArray(data?.content)
              ? data.content
              : Array.isArray(data?.data)
                ? data.data
                : [];

        setLogs(logList);
      } catch (err) {
        setLogsError(
          "Unable to load logs. Check whether GET /api/logs is available in your backend."
        );
        console.error("Logs API Error:", err);
      } finally {
        setLogsLoading(false);
      }
    };

    fetchLogs();
  }, [activePage]);

  // Dashboard summary cards
  const stats = [
    {
      title: "Monitored Services",
      value: loading ? "..." : summary?.totalServices ?? 0,
      subtitle: "Services registered",
      icon: Server,
      color: "blue"
    },
    {
      title: "Total Logs",
      value: loading ? "..." : summary?.totalLogs ?? 0,
      subtitle: "Logs ingested",
      icon: FileText,
      color: "purple"
    },
    {
      title: "Open Faults",
      value: loading ? "..." : summary?.totalOpenAlerts ?? 0,
      subtitle: "Requires attention",
      icon: AlertTriangle,
      color: "red"
    },
    {
      title: "Resolved Faults",
      value: loading ? "..." : summary?.totalResolvedAlerts ?? 0,
      subtitle: "Successfully resolved",
      icon: CheckCircle,
      color: "green"
    }
  ];

  // Get only open fault events
  const openFaults = faultEvents.filter(
    (event) => event.status === "OPEN"
  );

  // Safely get service name from a log
  const getLogService = (log) => {
    if (log.serviceName) return log.serviceName;

    if (log.service?.name) return log.service.name;

    const matchedService = services.find(
      (service) => Number(service.id) === Number(log.serviceId)
    );

    return matchedService?.name || `Service #${log.serviceId}`;
  };

  // Log filtering
  const filteredLogs = logs.filter((log) => {
    const message = String(log.message || "").toLowerCase();
    const level = String(log.level || "").toUpperCase();
    const service = String(getLogService(log));

    const searchText = logSearch.trim().toLowerCase();

    const matchesSearch =
      message.includes(searchText) ||
      service.toLowerCase().includes(searchText);

    const matchesLevel =
      logLevel === "ALL" || level === logLevel;

    const matchesService =
      logService === "ALL" || service === logService;

    return matchesSearch && matchesLevel && matchesService;
  });

  const serviceOptions = [
    ...new Set(logs.map(getLogService))
  ];

  const clearLogFilters = () => {
    setLogSearch("");
    setLogLevel("ALL");
    setLogService("ALL");
  };

  const formatDate = (date) => {
    if (!date) return "N/A";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "N/A";
    }

    return parsedDate.toLocaleString();
  };

  // ==============================
  // FAULT SEVERITY BADGES
  // ==============================

  const getSeverityStyle = (severity) => {
    const styles = {
      LOW: {
        background: "#14532d",
        color: "#86efac"
      },
      MEDIUM: {
        background: "#713f12",
        color: "#fde68a"
      },
      HIGH: {
        background: "#7f1d1d",
        color: "#fca5a5"
      },
      CRITICAL: {
        background: "#581c87",
        color: "#e9d5ff"
      }
    };

    const selectedSeverity = String(
      severity || "LOW"
    ).toUpperCase();

    return {
      padding: "5px 10px",
      borderRadius: "6px",
      fontSize: "12px",
      fontWeight: "600",
      display: "inline-block",
      ...(
        styles[selectedSeverity] || styles.LOW
      )
    };
  };

  // ==============================
  // ALERT MANAGEMENT
  // ==============================

  const handleResolve = async (eventId) => {
    const confirmed = window.confirm(
      "Are you sure you want to resolve this alert?"
    );

    if (!confirmed) return;

    setResolvingId(eventId);
    setAlertMessage("");
    setAlertMessageType("");

    try {
      const response = await fetch(
        `http://localhost:8080/api/fault-events/${eventId}/resolve`,
        {
          method: "PATCH"
        }
      );

      if (!response.ok) {
        throw new Error(
          `Unable to resolve alert. Server returned ${response.status}.`
        );
      }

      const updatedEvent = await response.json();

      // Update the selected event immediately
      setFaultEvents((previousEvents) =>
        previousEvents.map((event) =>
          event.id === eventId ? updatedEvent : event
        )
      );

      setAlertMessage("Alert resolved successfully!");
      setAlertMessageType("success");

      // Refresh dashboard summary and fault events
      try {
        const [summaryData, eventsData] = await Promise.all([
          apiGet("/api/dashboard/summary"),
          apiGet("/api/fault-events")
        ]);

        setSummary(summaryData);

        setFaultEvents(
          Array.isArray(eventsData)
            ? eventsData
            : eventsData ? [eventsData] : []
        );
      } catch (refreshError) {
        console.error(
          "Dashboard refresh error:",
          refreshError
        );
      }

    } catch (err) {
      console.error("Resolve Alert Error:", err);

      setAlertMessage(
        err.message || "Failed to resolve alert."
      );
      setAlertMessageType("error");
    } finally {
      setResolvingId(null);
    }
  };

  // ==============================
  // MONITORING STATISTICS
  // ==============================

  const severityLevels = ["INFO", "WARN", "ERROR", "DEBUG"];

  const severityStats = severityLevels.map((level) => ({
    level,
    count: logs.filter(
      (log) => String(log.level || "").toUpperCase() === level
    ).length
  }));

  const maxSeverityCount = Math.max(
    1,
    ...severityStats.map((item) => item.count)
  );

  // Count logs generated by each service
  const serviceStats = Object.entries(
    logs.reduce((counts, log) => {
      const service = getLogService(log);
      counts[service] = (counts[service] || 0) + 1;
      return counts;
    }, {})
  )
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  const maxServiceCount = Math.max(
    1,
    ...serviceStats.map((item) => item.count)
  );

  // Prepare ERROR activity according to selected date range
  const getDateKey = (date) => {
    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0")
    ].join("-");
  };

  const errorLogs = logs.filter((log) => {
    return (
      String(log.level || "").toUpperCase() === "ERROR" &&
      !Number.isNaN(
        new Date(log.timestamp || log.createdAt).getTime()
      )
    );
  });

  let dailyErrorStats = [];

  if (dateRange === "ALL") {
    const groupedErrors = {};

    errorLogs.forEach((log) => {
      const date = new Date(log.timestamp || log.createdAt);
      const key = getDateKey(date);

      groupedErrors[key] = (groupedErrors[key] || 0) + 1;
    });

    dailyErrorStats = Object.entries(groupedErrors)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => ({
        label: new Date(`${key}T00:00:00`).toLocaleDateString(
          "en-IN",
          { day: "2-digit", month: "short" }
        ),
        count
      }));
  } else {
    const numberOfDays = Number(dateRange);

    dailyErrorStats = Array.from(
      { length: numberOfDays },
      (_, index) => {
        const date = new Date();
        date.setHours(0, 0, 0, 0);
        date.setDate(
          date.getDate() - (numberOfDays - 1 - index)
        );

        const dateKey = getDateKey(date);

        const count = errorLogs.filter((log) => {
          const logDate = new Date(
            log.timestamp || log.createdAt
          );
          return getDateKey(logDate) === dateKey;
        }).length;

        return {
          label: date.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short"
          }),
          count
        };
      }
    );
  }

  const maxDailyErrors = Math.max(
    1,
    ...dailyErrorStats.map((item) => item.count)
  );

  // ==============================
  // MONITORING CHARTS
  // ==============================

  const renderMonitoringCharts = () => (
    <>
      <section className="monitoring-charts">

        {/* Log Severity Distribution */}
        <div className="chart-panel">

          <div className="panel-header">
            <h3>Daily Error Activity</h3>

            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              style={{
                padding: "8px 12px",
                borderRadius: "6px",
                background: "#1e293b",
                color: "#f8fafc",
                border: "1px solid #475569",
                cursor: "pointer"
              }}
            >
              <option value="7">Last 7 Days</option>
              <option value="30">Last 30 Days</option>
              <option value="ALL">All Time</option>
            </select>
          </div>

          <p className="chart-subtitle">
            Breakdown of application logs by severity
          </p>

          {logsLoading ? (
            <p className="chart-empty">
              Loading log statistics...
            </p>
          ) : logsError ? (
            <p className="chart-empty">{logsError}</p>
          ) : logs.length === 0 ? (
            <p className="chart-empty">
              No log data available.
            </p>
          ) : (
            severityStats.map((item) => {
              const percentage =
                (item.count / maxSeverityCount) * 100;

              return (
                <div className="severity-row" key={item.level}>
                  <span className="severity-label">
                    {item.level}
                  </span>

                  <div className="severity-track">
                    <div
                      className={`severity-fill severity-${item.level.toLowerCase()}`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>

                  <span className="severity-count">
                    {item.count}
                  </span>
                </div>
              );
            })
          )}
        </div>

        {/* Service Statistics */}
        <div className="chart-panel">
          <div className="panel-header">
            <h3>Logs by Service</h3>
            <Server size={20} />
          </div>

          <p className="chart-subtitle">
            Number of logs generated by each service
          </p>

          {logsLoading ? (
            <p className="chart-empty">
              Loading service statistics...
            </p>
          ) : logsError ? (
            <p className="chart-empty">{logsError}</p>
          ) : serviceStats.length === 0 ? (
            <p className="chart-empty">
              No service log data available.
            </p>
          ) : (
            serviceStats.map((item) => (
              <div className="service-stat" key={item.name}>
                <div className="service-stat-header">
                  <span>{item.name}</span>
                  <span>{item.count} logs</span>
                </div>

                <div className="service-stat-track">
                  <div
                    className="service-stat-fill"
                    style={{
                      width: `${
                        (item.count / maxServiceCount) * 100
                      }%`
                    }}
                  />
                </div>
              </div>
            ))
          )}
        </div>

      </section>

      {/* Daily Error Activity */}
      <section
        className="chart-panel"
        style={{ marginTop: "20px" }}
      >
        <div className="panel-header">
          <h3>Daily Error Activity</h3>
          <Activity size={20} />
        </div>

        <p className="chart-subtitle">
          Number of ERROR logs recorded during the selected date range
        </p>

        {logsLoading ? (
          <p className="chart-empty">
            Loading error activity...
          </p>
        ) : logsError ? (
          <p className="chart-empty">{logsError}</p>
        ) : dailyErrorStats.length === 0 ? (
          <p className="chart-empty">
            No error activity available for this period.
          </p>
        ) : (
          dailyErrorStats.map((item) => (
            <div className="severity-row" key={item.label}>
              <span className="severity-label">
                {item.label}
              </span>

              <div className="severity-track">
                <div
                  className="severity-fill severity-error"
                  style={{
                    width: `${
                      (item.count / maxDailyErrors) * 100
                    }%`
                  }}
                />
              </div>

              <span className="severity-count">
                {item.count}
              </span>
            </div>
          ))
        )}
      </section>
    </>
  );

  // ==============================
  // OVERVIEW
  // ==============================

  const renderOverview = () => (
    <>
      <section className="welcome-section">
        <h2>Welcome to FaultLens</h2>
        <p>
          Your centralized application monitoring
          and fault detection platform.
        </p>
      </section>

      <section className="stats-grid">
        {stats.map((item) => {
          const Icon = item.icon;

          return (
            <div className="stat-card" key={item.title}>
              <div className={`stat-icon ${item.color}`}>
                <Icon size={23} />
              </div>

              <h3>{item.title}</h3>
              <h2>{item.value}</h2>
              <p>{item.subtitle}</p>
            </div>
          );
        })}
      </section>

      {error && <p>{error}</p>}

      <p className="fault-time">
        <Clock size={13} />
        Dashboard automatically refreshes every 15 seconds.
      </p>

      <section className="dashboard-grid">
        <div className="dashboard-panel">
          <div className="panel-header">
            <h3>Recent Fault Events</h3>
            <Activity size={20} />
          </div>

          {loading ? (
            <p>Loading fault events...</p>
          ) : faultEvents.length === 0 ? (
            <p>No fault events found.</p>
          ) : (
            faultEvents.map((event) => {
              const isOpen = event.status === "OPEN";
              const EventIcon = isOpen
                ? AlertTriangle
                : CheckCircle;

              return (
                <div className="fault-item" key={event.id}>
                  <div
                    className={`fault-icon ${
                      isOpen ? "" : "resolved"
                    }`}
                  >
                    <EventIcon size={20} />
                  </div>

                  <div>
                    <h4>
                      {isOpen
                        ? "High error rate detected"
                        : "Fault resolved"}
                    </h4>

                    <p>{event.serviceName}</p>

                    <span className="fault-time">
                      <Clock size={13} />
                      {event.errorCount} errors in{" "}
                      {event.windowSeconds} seconds
                    </span>

                    <p className="fault-time">
                      {formatDate(event.startedAt)}
                    </p>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                      alignItems: "flex-end"
                    }}
                  >
                    <span style={getSeverityStyle(event.severity)}>
                      {event.severity || "LOW"}
                    </span>

                    <span
                      className={
                        isOpen
                          ? "fault-status"
                          : "resolved-status"
                      }
                    >
                      {event.status}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="dashboard-panel service-panel">
          <div className="panel-header">
            <h3>Service Health</h3>
            <Server size={20} />
          </div>

          {loading ? (
            <p>Loading services...</p>
          ) : services.length === 0 ? (
            <p>No services registered.</p>
          ) : (
            services.map((service) => (
              <div className="service-item" key={service.id}>
                <div>
                  <h4>{service.name}</h4>
                  <p>{service.environment}</p>
                </div>

                <span className="service-status">
                  REGISTERED
                </span>
              </div>
            ))
          )}
        </div>
      </section>

      {renderMonitoringCharts()}
    </>
  );

  // ==============================
  // SERVICES
  // ==============================

  const renderServices = () => (
    <div className="dashboard-panel">
      <div className="panel-header">
        <h3>Registered Services</h3>
        <Server size={20} />
      </div>

      {loading ? (
        <p>Loading services...</p>
      ) : services.length === 0 ? (
        <p>No services registered yet.</p>
      ) : (
        services.map((service) => (
          <div className="service-item" key={service.id}>
            <div>
              <h4>{service.name}</h4>
              <p>{service.description || "No description"}</p>
              <p>Environment: {service.environment}</p>
            </div>

            <span className="service-status">REGISTERED</span>
          </div>
        ))
      )}
    </div>
  );

  // ==============================
  // FAULT EVENTS
  // ==============================

  // Fault severity statistics are calculated from all fault events.
  const faultStatistics = {
    LOW: faultEvents.filter(
      (event) => String(event.severity || "LOW").toUpperCase() === "LOW"
    ).length,
    MEDIUM: faultEvents.filter(
      (event) => String(event.severity || "").toUpperCase() === "MEDIUM"
    ).length,
    HIGH: faultEvents.filter(
      (event) => String(event.severity || "").toUpperCase() === "HIGH"
    ).length,
    CRITICAL: faultEvents.filter(
      (event) => String(event.severity || "").toUpperCase() === "CRITICAL"
    ).length
  };

  // Apply both severity and status filters.
  const filteredFaultEvents = faultEvents.filter((event) => {
    const eventSeverity = String(event.severity || "LOW").toUpperCase();
    const eventStatus = String(event.status || "").toUpperCase();

    const matchesSeverity =
      severityFilter === "ALL" || eventSeverity === severityFilter;
    const matchesStatus =
      statusFilter === "ALL" || eventStatus === statusFilter;

    return matchesSeverity && matchesStatus;
  });

  const renderFaultEvents = () => (
    <div className="dashboard-panel">
      {/* Fault Severity Statistics */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
          gap: "15px",
          marginBottom: "25px"
        }}
      >
        {[
          { label: "LOW", count: faultStatistics.LOW, color: "#22c55e" },
          { label: "MEDIUM", count: faultStatistics.MEDIUM, color: "#eab308" },
          { label: "HIGH", count: faultStatistics.HIGH, color: "#ef4444" },
          { label: "CRITICAL", count: faultStatistics.CRITICAL, color: "#a855f7" }
        ].map((item) => (
          <div
            key={item.label}
            style={{
              background: "#1e293b",
              padding: "18px",
              borderRadius: "10px",
              borderLeft: `4px solid ${item.color}`
            }}
          >
            <p style={{ color: item.color, fontWeight: "600" }}>
              {item.label}
            </p>
            <h2 style={{ marginTop: "8px", fontSize: "28px" }}>
              {item.count}
            </h2>
            <p style={{ color: "#94a3b8", fontSize: "12px" }}>
              Fault Events
            </p>
          </div>
        ))}
      </div>

      <div className="panel-header">
        <h3>All Fault Events</h3>
        <Activity size={20} />
      </div>

      {/* Fault event filters */}
      <div
        style={{
          display: "flex",
          gap: "16px",
          flexWrap: "wrap",
          alignItems: "center",
          margin: "20px 0"
        }}
      >
        <div>
          <label style={{ marginRight: "10px" }}>
            Filter by Severity:
          </label>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            style={{
              padding: "10px 14px",
              borderRadius: "6px",
              background: "#1e293b",
              color: "white",
              border: "1px solid #475569"
            }}
          >
            <option value="ALL">All Severities</option>
            <option value="LOW">LOW</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HIGH">HIGH</option>
            <option value="CRITICAL">CRITICAL</option>
          </select>
        </div>

        <div>
          <label style={{ marginRight: "10px" }}>
            Filter by Status:
          </label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{
              padding: "10px 14px",
              borderRadius: "6px",
              background: "#1e293b",
              color: "white",
              border: "1px solid #475569"
            }}
          >
            <option value="ALL">All Statuses</option>
            <option value="OPEN">OPEN</option>
            <option value="RESOLVED">RESOLVED</option>
          </select>
        </div>

        <button
          onClick={() => {
            setSeverityFilter("ALL");
            setStatusFilter("ALL");
          }}
          style={{
            padding: "10px 14px",
            borderRadius: "6px",
            cursor: "pointer"
          }}
        >
          Clear Filters
        </button>
      </div>

      <p style={{ marginBottom: "16px" }}>
        Showing <strong>{filteredFaultEvents.length}</strong> of{" "}
        <strong>{faultEvents.length}</strong> fault events
      </p>

      {loading ? (
        <p>Loading fault events...</p>
      ) : filteredFaultEvents.length === 0 ? (
        <p>No fault events match the selected filters.</p>
      ) : (
        filteredFaultEvents.map((event) => (
          <div className="fault-item" key={event.id}>
            <div className="fault-icon">
              {event.status === "OPEN" ? (
                <AlertTriangle size={20} />
              ) : (
                <CheckCircle size={20} />
              )}
            </div>

            <div>
              <h4>{event.serviceName}</h4>
              <p>{event.errorCount} errors detected</p>
              <p className="fault-time">
                Started: {formatDate(event.startedAt)}
              </p>
              {event.resolvedAt && (
                <p className="fault-time">
                  Resolved: {formatDate(event.resolvedAt)}
                </p>
              )}
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                alignItems: "flex-end"
              }}
            >
              <span style={getSeverityStyle(event.severity)}>
                {event.severity || "LOW"}
              </span>
              <span
                className={
                  event.status === "OPEN"
                    ? "fault-status"
                    : "resolved-status"
                }
              >
                {event.status}
              </span>
            </div>
          </div>
        ))
      )}
    </div>
  );




  // ==============================
  // LOGS
  // ==============================

  const renderLogs = () => (
    <div className="dashboard-panel">
      <div className="panel-header">
        <h3>Application Logs</h3>
        <FileText size={20} />
      </div>

      {logsLoading ? (
        <p>Loading logs...</p>
      ) : logsError ? (
        <p>{logsError}</p>
      ) : (
        <>
          <div
            style={{
              display: "flex",
              gap: "12px",
              flexWrap: "wrap",
              margin: "20px 0",
              alignItems: "center"
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                flex: "1",
                minWidth: "180px"
              }}
            >
              <Search size={18} />

              <input
                type="text"
                placeholder="Search logs..."
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                style={{
                  padding: "10px",
                  width: "100%",
                  borderRadius: "6px",
                  border: "1px solid #475569",
                  background: "#1e293b",
                  color: "white"
                }}
              />
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px"
              }}
            >
              <Filter size={16} />

              <select
                value={logLevel}
                onChange={(e) => setLogLevel(e.target.value)}
                style={{
                  padding: "10px",
                  borderRadius: "6px"
                }}
              >
                <option value="ALL">All Levels</option>
                <option value="INFO">INFO</option>
                <option value="WARN">WARN</option>
                <option value="ERROR">ERROR</option>
                <option value="DEBUG">DEBUG</option>
              </select>
            </div>

            <select
              value={logService}
              onChange={(e) => setLogService(e.target.value)}
              style={{
                padding: "10px",
                borderRadius: "6px"
              }}
            >
              <option value="ALL">All Services</option>

              {serviceOptions.map((service) => (
                <option key={service} value={service}>
                  {service}
                </option>
              ))}
            </select>

            <button
              onClick={clearLogFilters}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                padding: "10px",
                borderRadius: "6px",
                cursor: "pointer"
              }}
            >
              <X size={16} />
              Clear Filters
            </button>
          </div>

          <p style={{ marginBottom: "16px" }}>
            Showing <strong>{filteredLogs.length}</strong> of{" "}
            <strong>{logs.length}</strong> logs
          </p>

          {filteredLogs.length === 0 ? (
            <p>No matching logs found.</p>
          ) : (
            filteredLogs.map((log, index) => (
              <div className="fault-item" key={log.id ?? index}>
                <div className="fault-icon">
                  <FileText size={20} />
                </div>

                <div>
                  <h4>{log.level || "LOG"}</h4>
                  <p>{log.message || "No message available"}</p>
                  <p>{getLogService(log)}</p>
                  <p className="fault-time">
                    {formatDate(log.timestamp || log.createdAt)}
                  </p>
                </div>
              </div>
            ))
          )}
        </>
      )}
    </div>
  );

  // ==============================
  // ALERTS
  // ==============================

  const renderAlerts = () => (
    <div className="dashboard-panel">
      <div className="panel-header">
        <h3>Open Alerts</h3>
        <Bell size={20} />
      </div>

      {alertMessage && (
        <p
          style={{
            margin: "12px 0",
            color: alertMessageType === "success"
              ? "#4ade80"
              : "#f87171"
          }}
        >
          {alertMessage}
        </p>
      )}

      {loading ? (
        <p>Loading alerts...</p>
      ) : openFaults.length === 0 ? (
        <p>No open alerts. All detected faults are resolved.</p>
      ) : (
        openFaults.map((event) => (
          <div className="fault-item" key={event.id}>
            <div className="fault-icon">
              <AlertTriangle size={20} />
            </div>

            <div>
              <h4>High error rate detected</h4>
              <p>{event.serviceName}</p>

              <p>
                {event.errorCount} errors in{" "}
                {event.windowSeconds} seconds
              </p>

              <p className="fault-time">
                {formatDate(event.startedAt)}
              </p>
            </div>

            <div
              style={{
                marginLeft: "auto",
                display: "flex",
                alignItems: "center",
                gap: "12px",
                flexWrap: "wrap"
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                  alignItems: "flex-end"
                }}
              >
                <span style={getSeverityStyle(event.severity)}>
                  {event.severity || "LOW"}
                </span>

                <span className="fault-status">OPEN</span>
              </div>

              <button
                onClick={() => handleResolve(event.id)}
                disabled={resolvingId === event.id}
                style={{
                  padding: "9px 14px",
                  borderRadius: "6px",
                  border: "none",
                  background: "#16a34a",
                  color: "white",
                  cursor: resolvingId === event.id
                    ? "not-allowed"
                    : "pointer",
                  opacity: resolvingId === event.id ? 0.6 : 1
                }}
              >
                {resolvingId === event.id
                  ? "Resolving..."
                  : "Resolve"}
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );

  // ==============================
  // SETTINGS
  // ==============================

  const renderSettings = () => (
    <div className="dashboard-panel">
      <div className="panel-header">
        <h3>Settings</h3>
      </div>

      <p>
        FaultLens application settings will be added in a future phase.
      </p>

      <p>Dashboard refresh interval: 15 seconds.</p>
    </div>
  );

  // ==============================
  // PAGE NAVIGATION
  // ==============================

  const renderPage = () => {
    switch (activePage) {
      case "Services":
        return renderServices();

      case "Fault Events":
        return renderFaultEvents();

      case "Logs":
        return renderLogs();

      case "Alerts":
        return renderAlerts();

      case "Settings":
        return renderSettings();

      default:
        return renderOverview();
    }
  };

  return (
    <div className="app-container">
      <Sidebar
        activePage={activePage}
        setActivePage={setActivePage}
      />

      <main className="main-content">
        <header className="top-header">
          <div>
            <h1>{activePage}</h1>
            <p>Monitor your application health and performance.</p>
          </div>

          <div className="system-status">
            <span className="status-dot"></span>
            System Monitoring
          </div>
        </header>

        {renderPage()}

        <footer className="dashboard-footer">
          FaultLens © 2026 | Application Monitoring Platform
        </footer>
      </main>
    </div>
  );
}

export default App;
