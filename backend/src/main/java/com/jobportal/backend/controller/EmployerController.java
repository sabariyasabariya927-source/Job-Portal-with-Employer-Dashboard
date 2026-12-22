
package com.jobportal.backend.controller;

import java.util.List;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import com.jobportal.backend.entity.Employer;
import com.jobportal.backend.repository.EmployerRepository;

@RestController
@RequestMapping("/api/employers")
public class EmployerController {

    @Autowired
    private EmployerRepository repo;

    @PostMapping("/add")
    public Employer addEmployer(@RequestBody Employer employer) {
        return repo.save(employer);
    }

    @GetMapping
    public List<Employer> getAllEmployers() {
        return repo.findAll();
    }

    @GetMapping("/{id}")
    public Optional<Employer> getEmployerById(@PathVariable Integer id) {
        return repo.findById(id);
    }

    @PutMapping("/{id}")
    public Optional<Employer> updateEmployer(
            @PathVariable Integer id,
            @RequestBody Employer newData) {

        return repo.findById(id).map(oldData -> {
            oldData.setUserID(newData.getUserID());
            oldData.setCompanyName(newData.getCompanyName());
            oldData.setCompanyDescription(newData.getCompanyDescription());
            oldData.setLocation(newData.getLocation());

            return repo.save(oldData);
        });
    }

    @DeleteMapping("/{id}")
    public String deleteEmployer(@PathVariable Integer id) {
        if (!repo.existsById(id)) {
            return "Employer not found!";
        }

        repo.deleteById(id);
        return "Employer deleted successfully!";
    }
}
