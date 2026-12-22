
package com.jobportal.backend.controller;

import java.util.List;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import com.jobportal.backend.entity.Company;
import com.jobportal.backend.repository.CompanyRepository;

@RestController
@RequestMapping("/api/companies")
public class CompanyController {

    @Autowired
    private CompanyRepository repo;

    @PostMapping("/add")
    public Company addCompany(@RequestBody Company company) {
        company.setCompanyNameDb(company.getCompanyName());
        return repo.save(company);
    }

    @GetMapping
    public List<Company> getAllCompanies() {
        return repo.findAll();
    }

    @GetMapping("/{id}")
    public Optional<Company> getCompanyById(@PathVariable Long id) {
        return repo.findById(id);
    }

    @PutMapping("/{id}")
    public Company updateCompany(@PathVariable Long id,
                                 @RequestBody Company company) {
        Company existing = repo.findById(id)
                .orElseThrow(() -> new RuntimeException("Company not found"));

        existing.setEmployerID(company.getEmployerID());
        existing.setCategoryID(company.getCategoryID());
        existing.setCompanyName(company.getCompanyName());
        existing.setDescription(company.getDescription());
        existing.setLocation(company.getLocation());
        existing.setWebsite(company.getWebsite());

        return repo.save(existing);
    }

    @DeleteMapping("/{id}")
    public String deleteCompany(@PathVariable Long id) {
        Company company = repo.findById(id)
                .orElseThrow(() -> new RuntimeException("Company not found"));

        repo.delete(company);
        return "Company deleted successfully!";
    }
}
