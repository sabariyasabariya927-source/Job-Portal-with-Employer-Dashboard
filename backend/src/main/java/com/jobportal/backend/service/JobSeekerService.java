
package com.jobportal.backend.service;

import java.util.List;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.jobportal.backend.entity.JobSeeker;
import com.jobportal.backend.entity.User;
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

    public Optional<JobSeeker> getJobSeekerByUserId(Long userId) {
        if (userId == null) {
            return Optional.empty();
        }
        return repo.findFirstByUserIDOrderBySeekerIDAsc(userId);
    }

    @Transactional
    public JobSeeker ensureJobSeekerProfile(User user) {
        if (user == null || user.getId() == null) {
            return null;
        }
        if (user.getRole() == null
                || !"JOBSEEKER".equalsIgnoreCase(user.getRole().trim())) {
            return null;
        }

        Long userId = user.getId().longValue();
        Optional<JobSeeker> existing =
                repo.findFirstByUserIDOrderBySeekerIDAsc(userId);
        if (existing.isPresent()) {
            return existing.get();
        }

        JobSeeker profile = new JobSeeker(
                userId,
                user.getName(),
                user.getEmail()
        );
        return repo.save(profile);
    }

    public Optional<JobSeeker> updateJobSeeker(Long id, JobSeeker newData) {
        return repo.findById(id).map(oldData -> {
            if (newData.getUserID() != null) {
                oldData.setUserID(newData.getUserID());
            }
            if (newData.getFullName() != null && !newData.getFullName().trim().isEmpty()) {
                oldData.setFullName(newData.getFullName().trim());
            }
            if (newData.getEmail() != null && !newData.getEmail().trim().isEmpty()) {
                oldData.setEmail(newData.getEmail().trim().toLowerCase());
            }
            return repo.save(oldData);
        });
    }

    public void deleteJobSeeker(Long id) {
        repo.deleteById(id);
    }
}
