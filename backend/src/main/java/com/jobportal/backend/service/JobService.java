package com.jobportal.backend.service;

import java.util.List;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.jobportal.backend.entity.Job;
import com.jobportal.backend.repository.JobRepository;

@Service
public class JobService {

    private static final int MAX_TITLE_LENGTH = 150;
    private static final int MAX_LOCATION_LENGTH = 100;
    private static final int MAX_JOB_TYPE_LENGTH = 50;

    @Autowired
    private JobRepository repo;

    public Job addJob(Job job) {
        if (job == null) {
            throw new IllegalArgumentException("Job details are required.");
        }
        if (job.getEmployerID() == null) {
            throw new IllegalArgumentException("Employer ID is required.");
        }
        if (job.getTitle() == null || job.getTitle().trim().isEmpty()) {
            throw new IllegalArgumentException("Job title is required.");
        }
        job.setTitle(job.getTitle().trim());
        if (job.getDescription() != null) {
            job.setDescription(job.getDescription().trim());
        }
        if (job.getLocation() != null) {
            job.setLocation(job.getLocation().trim());
        }
        if (job.getJobType() != null) {
            job.setJobType(job.getJobType().trim());
        }
        validateJobFields(job);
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
            validateJobFields(existing);
            return repo.save(existing);
        });
    }

    public void validateJobFields(Job job) {
        if (job.getTitle() != null && job.getTitle().length() > MAX_TITLE_LENGTH) {
            throw new IllegalArgumentException("Job title exceeds maximum length of " + MAX_TITLE_LENGTH + " characters.");
        }
        if (job.getLocation() != null && job.getLocation().length() > MAX_LOCATION_LENGTH) {
            throw new IllegalArgumentException("Location exceeds maximum length of " + MAX_LOCATION_LENGTH + " characters.");
        }
        if (job.getJobType() != null && job.getJobType().length() > MAX_JOB_TYPE_LENGTH) {
            throw new IllegalArgumentException("Job type exceeds maximum length of " + MAX_JOB_TYPE_LENGTH + " characters.");
        }
        if (job.getSalary() != null && (!Double.isFinite(job.getSalary()) || job.getSalary() < 0)) {
            throw new IllegalArgumentException("Salary must be a valid non-negative number.");
        }
    }

    public void deleteJob(Integer id) {
        repo.deleteById(id);
    }
}
