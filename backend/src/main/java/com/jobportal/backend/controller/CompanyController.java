
package com.jobportal.backend.controller;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.jobportal.backend.entity.Company;
import com.jobportal.backend.repository.CompanyRepository;
import com.jobportal.backend.security.AuthPrincipal;
import com.jobportal.backend.security.SecurityUtils;

@RestController
@RequestMapping("/api/companies")
public class CompanyController {

    @Autowired
    private CompanyRepository repo;

    @PostMapping("/add")
    public ResponseEntity<?> addCompany(@RequestBody Company company) {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        if (principal.isEmployer()) {
            if (principal.getProfileId() == null) {
                return ResponseEntity.badRequest()
                        .body(Map.of("success", false, "message", "Employer profile not initialized."));
            }
            company.setEmployerID(principal.getProfileId().intValue());
        } else if (!principal.isAdmin()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        if (company.getCompanyName() == null || company.getCompanyName().trim().isEmpty()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("success", false, "message", "Company name is required."));
        }
        String trimmedName = company.getCompanyName().trim();
        if (trimmedName.length() > 150) {
            return ResponseEntity.badRequest()
                    .body(Map.of("success", false, "message", "Company name exceeds maximum length of 150 characters."));
        }
        if (company.getWebsite() != null && company.getWebsite().length() > 200) {
            return ResponseEntity.badRequest()
                    .body(Map.of("success", false, "message", "Website exceeds maximum length of 200 characters."));
        }
        company.setCompanyName(trimmedName);
        company.setCompanyNameDb(trimmedName);
        return ResponseEntity.ok(repo.save(company));
    }

    @GetMapping
    public List<Company> getAllCompanies() {
        return repo.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getCompanyById(@PathVariable Long id) {
        return repo.findById(id)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateCompany(@PathVariable Long id,
                                           @RequestBody Company company) {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        Optional<Company> existingOpt = repo.findById(id);
        if (existingOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        Company existing = existingOpt.get();
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        if (!principal.isAdmin() && !isOwningEmployer(principal, existing)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("success", false, "message", "You can only update your own company."));
        }

        if (company.getCompanyName() == null || company.getCompanyName().trim().isEmpty()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("success", false, "message", "Company name is required."));
        }
        String trimmedName = company.getCompanyName().trim();
        if (trimmedName.length() > 150) {
            return ResponseEntity.badRequest()
                    .body(Map.of("success", false, "message", "Company name exceeds maximum length of 150 characters."));
        }
        if (company.getWebsite() != null && company.getWebsite().length() > 200) {
            return ResponseEntity.badRequest()
                    .body(Map.of("success", false, "message", "Website exceeds maximum length of 200 characters."));
        }

        if (principal.isAdmin() && company.getEmployerID() != null) {
            existing.setEmployerID(company.getEmployerID());
        }
        existing.setCategoryID(company.getCategoryID());
        existing.setCompanyName(trimmedName);
        existing.setDescription(company.getDescription());
        existing.setLocation(company.getLocation());
        existing.setWebsite(company.getWebsite());

        return ResponseEntity.ok(repo.save(existing));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteCompany(@PathVariable Long id) {
        AuthPrincipal principal = SecurityUtils.currentPrincipal();
        Optional<Company> existingOpt = repo.findById(id);
        if (existingOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        if (!principal.isAdmin() && !isOwningEmployer(principal, existingOpt.get())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("success", false, "message", "You can only delete your own company."));
        }

        repo.delete(existingOpt.get());
        return ResponseEntity.ok("Company deleted successfully!");
    }

    private boolean isOwningEmployer(AuthPrincipal principal, Company company) {
        return principal.isEmployer()
                && principal.getProfileId() != null
                && company.getEmployerID() != null
                && principal.getProfileId().longValue() == company.getEmployerID().longValue();
    }
}
