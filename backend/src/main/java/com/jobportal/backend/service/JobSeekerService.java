
package com.jobportal.backend.service;

import java.util.List;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.jobportal.backend.entity.JobSeeker;
import com.jobportal.backend.repository.JobSeekerRepository;

@Service
public class JobSeekerService {

    @Autowired
    private JobSeekerRepository repo;

    public JobSeeker addJobSeeker(JobSeeker jobSeeker) {
        return repo.save(jobSeeker);
    }

    public List<JobSeeker> getAllJobSeekers() {
        return repo.findAll();
    }

    public Optional<JobSeeker> getJobSeekerById(Long id) {
        return repo.findById(id);
    }

    public Optional<JobSeeker> updateJobSeeker(Long id, JobSeeker newData) {
        return repo.findById(id).map(oldData -> {
            oldData.setUserID(newData.getUserID());
            oldData.setFullName(newData.getFullName());
            oldData.setEmail(newData.getEmail());
            return repo.save(oldData);
        });
    }

    public void deleteJobSeeker(Long id) {
        repo.deleteById(id);
    }
}
