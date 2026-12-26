package com.jobportal.backend.controller;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.jobportal.backend.entity.Job;
import com.jobportal.backend.security.AuthPrincipal;
import com.jobportal.backend.security.SecurityUtils;
import com.jobportal.backend.service.JobService;

@RestController
@RequestMapping("/api/jobs")
public class JobController {

    @Autowired
    private JobService service;

    @PostMapping("/add")
    public ResponseEntity<?> addJob(@RequestBody Job job) {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("success", false, "message", "Please log in to continue."));
        }
        if (principal.isEmployer()) {
            if (principal.getProfileId() == null) {
                return ResponseEntity.badRequest()
                        .body(Map.of("success", false, "message", "Employer profile not initialized. Please log in again."));
            }
            job.setEmployerID(principal.getProfileId().intValue());
        } else if (!principal.isAdmin()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("success", false, "message", "Only employers or administrators can post jobs."));
        }
        return ResponseEntity.ok(service.addJob(job));
    }

    @GetMapping
    public List<Job> getAllJobs() {
        return service.getAllJobs();
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getJobById(@PathVariable Integer id) {
        return service.getJobById(id)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateJob(
            @PathVariable Integer id,
            @RequestBody Job job) {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        Optional<Job> existingOpt = service.getJobById(id);
        if (existingOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        Job existing = existingOpt.get();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        if (!principal.isAdmin() && !isOwningEmployer(principal, existing)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("success", false, "message", "You can only edit your own job postings."));
        }
        return service.updateJob(id, job)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteJob(@PathVariable Integer id) {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        Optional<Job> existingOpt = service.getJobById(id);
        if (existingOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        if (!principal.isAdmin() && !isOwningEmployer(principal, existingOpt.get())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("success", false, "message", "You can only delete your own job postings."));
        }
        service.deleteJob(id);
        return ResponseEntity.ok("Job deleted successfully!");
    }

    private boolean isOwningEmployer(AuthPrincipal principal, Job job) {
        return principal.isEmployer()
                && principal.getProfileId() != null
                && job.getEmployerID() != null
                && principal.getProfileId().longValue() == job.getEmployerID().longValue();
    }
}
