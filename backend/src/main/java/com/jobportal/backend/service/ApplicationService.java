package com.jobportal.backend.service;

import com.jobportal.backend.entity.Application;
import com.jobportal.backend.repository.ApplicationRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class ApplicationService {

    @Autowired
    private ApplicationRepository repo;

    public Application addApplication(Application application) {
        return repo.save(application);
    }

    public List<Application> getAllApplications() {
        return repo.findAll();
    }

    public Optional<Application> getApplicationById(Long id) {
        return repo.findById(id);
    }

    public boolean existsByJobIdAndSeekerId(Long jobId, Long seekerId) {
        if (jobId == null || seekerId == null) {
            return false;
        }
        return repo.existsByJobIDAndSeekerID(jobId, seekerId);
    }

    public void deleteApplication(Long id) {
        repo.deleteById(id);
    }

    public Application updateStatus(Long id, String status) {
        Optional<Application> result = repo.findById(id);

        if (result.isPresent()) {
            Application application = result.get();
            application.setStatus(status);
            return repo.save(application);
        }

        return null;
    }
}