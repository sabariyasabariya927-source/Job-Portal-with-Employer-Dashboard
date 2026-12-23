
package com.jobportal.backend.controller;

import java.util.List;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.jobportal.backend.entity.Employer;
import com.jobportal.backend.repository.EmployerRepository;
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
    public Optional<Employer> getEmployerById(@PathVariable Long id) {
        return repo.findById(id);
    }

    @GetMapping("/user/{userId}")
    public ResponseEntity<?> getEmployerByUserId(@PathVariable Long userId) {
        return service.getEmployerByUserId(userId)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PutMapping("/{id}")
    public Optional<Employer> updateEmployer(
            @PathVariable Long id,
            @RequestBody Employer newData) {

        return repo.findById(id).map(oldData -> {
            oldData.setUserID(newData.getUserID());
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
    }

    @DeleteMapping("/{id}")
    public String deleteEmployer(@PathVariable Long id) {
        if (!repo.existsById(id)) {
            return "Employer not found!";
        }

        repo.deleteById(id);
        return "Employer deleted successfully!";
    }
}
