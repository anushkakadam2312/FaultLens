
package com.faultlens.backend.controller;

import com.faultlens.backend.dto.FaultEventResponse;
import com.faultlens.backend.service.FaultEventService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/fault-events")
public class FaultEventController {

    private final FaultEventService faultEventService;

    public FaultEventController(FaultEventService faultEventService) {
        this.faultEventService = faultEventService;
    }

    // Get all fault events
    @GetMapping
    public ResponseEntity<List<FaultEventResponse>> getAllEvents() {
        return ResponseEntity.ok(
                faultEventService.getAllEvents()
        );
    }

    // Get fault event by ID
    @GetMapping("/{id}")
    public ResponseEntity<FaultEventResponse> getEventById(
            @PathVariable Long id) {

        return ResponseEntity.ok(
                faultEventService.getEventById(id)
        );
    }

    // Get fault events by service ID
    @GetMapping("/service/{serviceId}")
    public ResponseEntity<List<FaultEventResponse>> getEventsByService(
            @PathVariable Long serviceId) {

        return ResponseEntity.ok(
                faultEventService.getEventsByService(serviceId)
        );
    }

    // Resolve a fault event
    @PatchMapping("/{id}/resolve")
    public ResponseEntity<FaultEventResponse> resolveEvent(
            @PathVariable Long id) {

        return ResponseEntity.ok(
                faultEventService.resolveEvent(id)
        );
    }

    // Get fault events by status
    @GetMapping("/status/{status}")
    public ResponseEntity<List<FaultEventResponse>> getEventsByStatus(
            @PathVariable String status) {

        return ResponseEntity.ok(
                faultEventService.getEventsByStatus(status)
        );
    }
}
