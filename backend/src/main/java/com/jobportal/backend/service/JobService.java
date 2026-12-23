package com.jobportal.backend.service;

import java.util.List;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.jobportal.backend.entity.Job;
import com.jobportal.backend.repository.JobRepository;

@Service
public class JobService {

    @Autowired
    private JobRepository repo;

    public Job addJob(Job job) {
        return repo.save(job);
    }

    public List<Job> getAllJobs() {
        return repo.findAll();
    }

    public Optional<Job> getJobById(Integer id) {
        return repo.findById(id);
    }

    public Optional<Job> updateJob(Integer id, Job updated) {
        return repo.findById(id).map(existing -> {
            if (updated.getTitle() != null && !updated.getTitle().trim().isEmpty()) {
                existing.setTitle(updated.getTitle().trim());
            }
            if (updated.getDescription() != null) {
                existing.setDescription(updated.getDescription().trim());
            }
            if (updated.getLocation() != null && !updated.getLocation().trim().isEmpty()) {
                existing.setLocation(updated.getLocation().trim());
            }
            if (updated.getSalary() != null) {
                existing.setSalary(updated.getSalary());
            }
            if (updated.getJobType() != null && !updated.getJobType().trim().isEmpty()) {
                existing.setJobType(updated.getJobType().trim());
            }
            if (updated.getCategoryID() != null) {
                existing.setCategoryID(updated.getCategoryID());
            }
            return repo.save(existing);
        });
    }

    public void deleteJob(Integer id) {
        repo.deleteById(id);
    }
}
