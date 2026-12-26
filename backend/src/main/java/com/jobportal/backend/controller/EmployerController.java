
package com.jobportal.backend.controller;

import java.util.List;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.jobportal.backend.entity.Employer;
import com.jobportal.backend.repository.EmployerRepository;
import com.jobportal.backend.security.AuthPrincipal;
import com.jobportal.backend.security.SecurityUtils;
import com.jobportal.backend.service.EmployerService;

@RestController
@RequestMapping("/api/employers")
public class EmployerController {

    @Autowired
    private EmployerRepository repo;

    @Autowired
    private EmployerService service;

    @PostMapping("/add")
    public Employer addEmployer(@RequestBody Employer employer) {
        return service.addEmployer(employer);
    }

    @GetMapping
    public List<Employer> getAllEmployers() {
        return repo.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getEmployerById(@PathVariable Long id) {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        if (!principal.isAdmin() && !(principal.isEmployer() && id.equals(principal.getProfileId()))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        return repo.findById(id)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @GetMapping("/user/{userId}")
    public ResponseEntity<?> getEmployerByUserId(@PathVariable Long userId) {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        if (!principal.isAdmin() && principal.getUserId().longValue() != userId) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        return service.getEmployerByUserId(userId)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateEmployer(
            @PathVariable Long id,
            @RequestBody Employer newData) {

        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        if (!principal.isAdmin() && !(principal.isEmployer() && id.equals(principal.getProfileId()))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }

        Optional<Employer> updated = repo.findById(id).map(oldData -> {
            if (principal.isAdmin() && newData.getUserID() != null) {
                oldData.setUserID(newData.getUserID());
            }
            oldData.setCompanyName(newData.getCompanyName());
            oldData.setCompanyDescription(newData.getCompanyDescription());
            if (newData.getLocation() != null && !newData.getLocation().trim().isEmpty()) {
                oldData.setLocation(newData.getLocation().trim());
            } else if (oldData.getLocation() == null || oldData.getLocation().trim().isEmpty()) {
                oldData.setLocation("Not specified");
            }
            service.validateEmployerFields(oldData);
            return repo.save(oldData);
        });

        return updated.<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteEmployer(@PathVariable Long id) {
        if (!repo.existsById(id)) {
            return ResponseEntity.notFound().build();
        }

        repo.deleteById(id);
        return ResponseEntity.ok("Employer deleted successfully!");
    }
}
