
package com.jobportal.backend.service;

import java.util.List;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.jobportal.backend.entity.Employer;
import com.jobportal.backend.repository.EmployerRepository;

@Service
public class EmployerService {

    @Autowired
    private EmployerRepository repo;

    public Employer addEmployer(Employer employer) {
        return repo.save(employer);
    }

    public List<Employer> getAllEmployers() {
        return repo.findAll();
    }

    public Optional<Employer> getEmployerById(Integer id) {
        return repo.findById(id);
    }

    public void deleteEmployer(Integer id) {
        repo.deleteById(id);
    }
}
