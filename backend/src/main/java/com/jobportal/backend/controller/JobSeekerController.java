
package com.jobportal.backend.controller;

import java.util.List;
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

import com.jobportal.backend.entity.JobSeeker;
import com.jobportal.backend.security.AuthPrincipal;
import com.jobportal.backend.security.SecurityUtils;
import com.jobportal.backend.service.JobSeekerService;

@RestController
@RequestMapping("/api/jobseekers")
public class JobSeekerController {

    @Autowired
    private JobSeekerService service;

    @PostMapping("/add")
    public JobSeeker addJobSeeker(@RequestBody JobSeeker jobSeeker) {
        return service.addJobSeeker(jobSeeker);
    }

    @GetMapping
    public List<JobSeeker> getAllJobSeekers() {
        return service.getAllJobSeekers();
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getJobSeekerById(@PathVariable Long id) {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        if (!principal.isAdmin() && !principal.isEmployer()
                && !(principal.isJobSeeker() && id.equals(principal.getProfileId()))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        return service.getJobSeekerById(id)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @GetMapping("/user/{userId}")
    public ResponseEntity<?> getJobSeekerByUserId(@PathVariable Long userId) {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        if (!principal.isAdmin() && principal.getUserId().longValue() != userId) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        return service.getJobSeekerByUserId(userId)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateJobSeeker(
            @PathVariable Long id,
            @RequestBody JobSeeker jobSeeker) {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        if (!principal.isAdmin() && !(principal.isJobSeeker() && id.equals(principal.getProfileId()))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        Optional<JobSeeker> existingOpt = service.getJobSeekerById(id);
        if (existingOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        if (!principal.isAdmin()) {
            jobSeeker.setUserID(existingOpt.get().getUserID());
        }
        return service.updateJobSeeker(id, jobSeeker)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public String deleteJobSeeker(@PathVariable Long id) {
        service.deleteJobSeeker(id);
        return "Job Seeker deleted successfully!";
    }
}
