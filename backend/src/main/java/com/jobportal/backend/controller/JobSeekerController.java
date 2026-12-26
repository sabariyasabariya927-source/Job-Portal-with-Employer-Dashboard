
package com.jobportal.backend.controller;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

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
import com.jobportal.backend.service.ApplicationService;
import com.jobportal.backend.service.JobSeekerService;
import com.jobportal.backend.service.JobService;

@RestController
@RequestMapping("/api/jobseekers")
public class JobSeekerController {

    @Autowired
    private JobSeekerService service;

    @Autowired
    private ApplicationService applicationService;

    @Autowired
    private JobService jobService;

    @PostMapping("/add")
    public JobSeeker addJobSeeker(@RequestBody JobSeeker jobSeeker) {
        return service.addJobSeeker(jobSeeker);
    }

    @GetMapping
    public ResponseEntity<?> getAllJobSeekers() {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        List<JobSeeker> all = service.getAllJobSeekers();
        if (principal.isAdmin()) {
            return ResponseEntity.ok(all);
        }
        if (principal.isEmployer()) {
            Set<Long> applicantSeekerIds = getEmployerApplicantSeekerIds(principal);
            return ResponseEntity.ok(all.stream()
                    .filter(s -> s.getSeekerID() != null && applicantSeekerIds.contains(s.getSeekerID()))
                    .toList());
        }
        return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getJobSeekerById(@PathVariable Long id) {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        boolean allowed = principal.isAdmin()
                || (principal.isJobSeeker() && id.equals(principal.getProfileId()))
                || (principal.isEmployer() && getEmployerApplicantSeekerIds(principal).contains(id));
        if (!allowed) {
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
    public ResponseEntity<?> deleteJobSeeker(@PathVariable Long id) {
        if (service.getJobSeekerById(id).isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        service.deleteJobSeeker(id);
        return ResponseEntity.ok("Job Seeker deleted successfully!");
    }

    private Set<Long> getEmployerApplicantSeekerIds(AuthPrincipal principal) {
        if (principal.getProfileId() == null) {
            return Set.of();
        }
        Set<Long> myJobIds = jobService.getAllJobs().stream()
                .filter(j -> j.getEmployerID() != null
                        && j.getEmployerID().longValue() == principal.getProfileId().longValue())
                .map(j -> j.getJobID().longValue())
                .collect(Collectors.toSet());
        return applicationService.getAllApplications().stream()
                .filter(a -> a.getJobID() != null && myJobIds.contains(a.getJobID()) && a.getSeekerID() != null)
                .map(a -> a.getSeekerID())
                .collect(Collectors.toSet());
    }
}
