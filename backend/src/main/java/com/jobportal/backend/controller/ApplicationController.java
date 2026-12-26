package com.jobportal.backend.controller;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.jobportal.backend.entity.Application;
import com.jobportal.backend.entity.Job;
import com.jobportal.backend.entity.Resume;
import com.jobportal.backend.security.AuthPrincipal;
import com.jobportal.backend.security.SecurityUtils;
import com.jobportal.backend.service.ApplicationService;
import com.jobportal.backend.service.JobService;
import com.jobportal.backend.service.ResumeService;

@RestController
@RequestMapping("/api/applications")
public class ApplicationController {

    private static final Set<String> ALLOWED_STATUSES = Set.of(
            "Applied", "Under Review", "Shortlisted", "Selected", "Rejected");

    @Autowired
    private ApplicationService service;

    @Autowired
    private JobService jobService;

    @Autowired
    private ResumeService resumeService;

    @PostMapping("/add")
    public ResponseEntity<?> addApplication(@RequestBody Application application) {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        if (application == null || application.getJobID() == null) {
            return ResponseEntity.badRequest()
                    .body(Map.of("success", false, "message", "Job ID is required."));
        }
        if (principal.isJobSeeker()) {
            if (principal.getProfileId() == null) {
                return ResponseEntity.badRequest()
                        .body(Map.of("success", false, "message", "Job seeker profile not initialized."));
            }
            application.setSeekerID(principal.getProfileId());
            if (application.getResumeID() != null) {
                Optional<Resume> resumeOpt = resumeService.getResumeById(application.getResumeID());
                if (resumeOpt.isEmpty() || !principal.getProfileId().equals(resumeOpt.get().getSeekerID())) {
                    return ResponseEntity.status(HttpStatus.FORBIDDEN)
                            .body(Map.of("success", false, "message", "You can only apply with your own resume."));
                }
            }
            application.setStatus("Applied");
        } else if (!principal.isAdmin()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }

        if (application.getSeekerID() == null) {
            return ResponseEntity.badRequest()
                    .body(Map.of("success", false, "message", "Job seeker ID is required."));
        }

        if (jobService.getJobById(application.getJobID().intValue()).isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("success", false, "message", "The selected job posting was not found."));
        }

        if (service.existsByJobIdAndSeekerId(application.getJobID(), application.getSeekerID())) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("success", false, "message", "You have already applied for this job."));
        }

        return ResponseEntity.ok(service.addApplication(application));
    }

    @GetMapping
    public ResponseEntity<?> getAllApplications() {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        List<Application> all = service.getAllApplications();
        if (principal.isAdmin()) {
            return ResponseEntity.ok(all);
        }
        if (principal.isJobSeeker()) {
            if (principal.getProfileId() == null) {
                return ResponseEntity.ok(List.of());
            }
            return ResponseEntity.ok(all.stream()
                    .filter(a -> principal.getProfileId().equals(a.getSeekerID()))
                    .toList());
        }
        if (principal.isEmployer()) {
            Set<Long> myJobIds = getEmployerJobIds(principal);
            return ResponseEntity.ok(all.stream()
                    .filter(a -> a.getJobID() != null && myJobIds.contains(a.getJobID()))
                    .toList());
        }
        return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getApplicationById(@PathVariable Long id) {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        Optional<Application> opt = service.getApplicationById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        Application app = opt.get();
        if (!principal.isAdmin()
                && !(principal.isJobSeeker() && principal.getProfileId() != null
                        && principal.getProfileId().equals(app.getSeekerID()))
                && !isOwningEmployerForJob(principal, app.getJobID())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        return ResponseEntity.ok(app);
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<?> updateStatus(
            @PathVariable Long id,
            @RequestBody String status) {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        Optional<Application> opt = service.getApplicationById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        if (!principal.isAdmin() && !isOwningEmployerForJob(principal, opt.get().getJobID())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("success", false, "message", "You can only manage applicants for your own jobs."));
        }

        String cleaned = status == null ? "" : status.replace("\"", "").trim();
        String canonical = ALLOWED_STATUSES.stream()
                .filter(s -> s.equalsIgnoreCase(cleaned))
                .findFirst()
                .orElse(null);
        if (canonical == null) {
            return ResponseEntity.badRequest()
                    .body(Map.of("success", false,
                            "message", "Invalid status. Allowed values: Applied, Under Review, Shortlisted, Selected, Rejected."));
        }
        return ResponseEntity.ok(service.updateStatus(id, canonical));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteApplication(@PathVariable Long id) {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        Optional<Application> opt = service.getApplicationById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        if (!principal.isAdmin()
                && !(principal.isJobSeeker() && principal.getProfileId() != null
                        && principal.getProfileId().equals(opt.get().getSeekerID()))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        service.deleteApplication(id);
        return ResponseEntity.ok("Application deleted successfully!");
    }

    private Set<Long> getEmployerJobIds(AuthPrincipal principal) {
        if (principal.getProfileId() == null) {
            return Set.of();
        }
        return jobService.getAllJobs().stream()
                .filter(j -> j.getEmployerID() != null
                        && j.getEmployerID().longValue() == principal.getProfileId().longValue())
                .map(j -> j.getJobID().longValue())
                .collect(Collectors.toSet());
    }

    private boolean isOwningEmployerForJob(AuthPrincipal principal, Long jobId) {
        if (!principal.isEmployer() || principal.getProfileId() == null || jobId == null) {
            return false;
        }
        Optional<Job> jobOpt = jobService.getJobById(jobId.intValue());
        return jobOpt.isPresent()
                && jobOpt.get().getEmployerID() != null
                && jobOpt.get().getEmployerID().longValue() == principal.getProfileId().longValue();
    }
}