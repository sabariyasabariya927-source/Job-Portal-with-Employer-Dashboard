
package com.jobportal.backend.controller;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.jobportal.backend.entity.Application;
import com.jobportal.backend.entity.Resume;
import com.jobportal.backend.security.AuthPrincipal;
import com.jobportal.backend.security.SecurityUtils;
import com.jobportal.backend.service.ApplicationService;
import com.jobportal.backend.service.JobService;
import com.jobportal.backend.service.ResumeService;

@RestController
@RequestMapping("/api/resumes")
public class ResumeController {

    @Autowired
    private ResumeService service;

    @Autowired
    private ApplicationService applicationService;

    @Autowired
    private JobService jobService;

    @PostMapping("/add")
    public ResponseEntity<?> addResume(@RequestBody Resume resume) {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        if (principal.isJobSeeker()) {
            if (principal.getProfileId() == null) {
                return ResponseEntity.badRequest()
                        .body(Map.of("success", false, "message", "Job seeker profile not initialized."));
            }
            resume.setSeekerID(principal.getProfileId());
        } else if (!principal.isAdmin()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        return ResponseEntity.ok(service.addResume(resume));
    }

    @GetMapping
    public ResponseEntity<?> getAllResumes() {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        List<Resume> all = service.getAllResumes();
        if (principal.isAdmin()) {
            return ResponseEntity.ok(all);
        }
        if (principal.isJobSeeker()) {
            if (principal.getProfileId() == null) {
                return ResponseEntity.ok(List.of());
            }
            return ResponseEntity.ok(all.stream()
                    .filter(r -> principal.getProfileId().equals(r.getSeekerID()))
                    .toList());
        }
        if (principal.isEmployer()) {
            List<Application> empApps = getEmployerApplications(principal);
            Set<Long> allowedResumeIds = empApps.stream()
                    .map(Application::getResumeID)
                    .filter(id -> id != null)
                    .collect(Collectors.toSet());
            Set<Long> legacySeekerIds = empApps.stream()
                    .filter(a -> a.getResumeID() == null && a.getSeekerID() != null)
                    .map(Application::getSeekerID)
                    .collect(Collectors.toSet());
            return ResponseEntity.ok(all.stream()
                    .filter(r -> allowedResumeIds.contains(r.getResumeID())
                            || legacySeekerIds.contains(r.getSeekerID()))
                    .toList());
        }
        return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getResumeById(@PathVariable Long id) {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        Optional<Resume> opt = service.getResumeById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        if (!canViewResume(principal, opt.get())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        return ResponseEntity.ok(opt.get());
    }

    @PatchMapping("/{id}")
    public ResponseEntity<?> updateResume(
            @PathVariable Long id,
            @RequestBody Resume resume) {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        Optional<Resume> opt = service.getResumeById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        if (!principal.isAdmin() && !isOwner(principal, opt.get())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        return ResponseEntity.ok(service.updateResume(id, resume));
    }

    @PostMapping("/{id}/upload")
    public ResponseEntity<?> uploadResume(
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file) {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        Optional<Resume> opt = service.getResumeById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        if (!principal.isAdmin() && !isOwner(principal, opt.get())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }

        try {
            if (file == null || file.isEmpty()) {
                return ResponseEntity.badRequest()
                        .body(Map.of("success", false, "message", "Please select a PDF file."));
            }

            if (file.getOriginalFilename() == null
                    || !file.getOriginalFilename().toLowerCase().endsWith(".pdf")) {
                return ResponseEntity.badRequest()
                        .body(Map.of("success", false, "message", "Only PDF files are allowed."));
            }

            Resume resume = service.uploadResume(id, file);

            if (resume == null) {
                return ResponseEntity.badRequest()
                        .body(Map.of("success", false, "message", "Uploaded file must be a valid PDF document."));
            }

            return ResponseEntity.ok(resume);

        } catch (IOException e) {
            return ResponseEntity.internalServerError()
                    .body(Map.of("success", false, "message", "File upload failed."));
        }
    }

    @GetMapping("/{id}/view")
    public ResponseEntity<Resource> viewResume(@PathVariable Long id)
            throws IOException {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        Resume resume = service.getResumeById(id).orElse(null);

        if (resume == null) {
            return ResponseEntity.notFound().build();
        }
        if (!canViewResume(principal, resume)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }

        if (resume.getFilePath() == null || resume.getFilePath().isBlank()) {
            return ResponseEntity.notFound().build();
        }

        Path baseDir = Paths.get("uploads", "resumes").toAbsolutePath().normalize();
        String fileName = Paths.get(resume.getFilePath()).getFileName().toString();
        Path filePath = baseDir.resolve(fileName).normalize();

        if (!filePath.startsWith(baseDir) || !Files.exists(filePath) || !Files.isRegularFile(filePath)) {
            return ResponseEntity.notFound().build();
        }

        Resource resource = new UrlResource(filePath.toUri());

        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "inline; filename=\"" + fileName + "\"")
                .body(resource);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteResume(@PathVariable Long id) {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        Optional<Resume> opt = service.getResumeById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        if (!principal.isAdmin() && !isOwner(principal, opt.get())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        service.deleteResume(id);
        return ResponseEntity.ok("Resume deleted successfully!");
    }

    private boolean isOwner(AuthPrincipal principal, Resume resume) {
        return principal.isJobSeeker()
                && principal.getProfileId() != null
                && principal.getProfileId().equals(resume.getSeekerID());
    }

    private boolean canViewResume(AuthPrincipal principal, Resume resume) {
        if (principal.isAdmin() || isOwner(principal, resume)) {
            return true;
        }
        if (principal.isEmployer()) {
            List<Application> empApps = getEmployerApplications(principal);
            return empApps.stream().anyMatch(a ->
                    (a.getResumeID() != null && a.getResumeID().equals(resume.getResumeID()))
                    || (a.getResumeID() == null && a.getSeekerID() != null
                            && a.getSeekerID().equals(resume.getSeekerID())));
        }
        return false;
    }

    private List<Application> getEmployerApplications(AuthPrincipal principal) {
        if (principal.getProfileId() == null) {
            return List.of();
        }
        Set<Long> myJobIds = jobService.getAllJobs().stream()
                .filter(j -> j.getEmployerID() != null
                        && j.getEmployerID().longValue() == principal.getProfileId().longValue())
                .map(j -> j.getJobID().longValue())
                .collect(Collectors.toSet());
        return applicationService.getAllApplications().stream()
                .filter(a -> a.getJobID() != null && myJobIds.contains(a.getJobID()))
                .toList();
    }
}