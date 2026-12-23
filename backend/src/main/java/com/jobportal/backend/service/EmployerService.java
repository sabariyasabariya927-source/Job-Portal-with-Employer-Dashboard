
package com.jobportal.backend.service;

import java.util.List;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.jobportal.backend.entity.Employer;
import com.jobportal.backend.entity.User;
import com.jobportal.backend.repository.EmployerRepository;

@Service
public class EmployerService {

    private static final String DEFAULT_LOCATION = "Not specified";
    private static final int MAX_COMPANY_NAME_LENGTH = 150;
    private static final int MAX_COMPANY_DESCRIPTION_LEGACY_LENGTH = 255;
    private static final int MAX_COMPANY_DESCRIPTION_LENGTH = 500;
    private static final int MAX_LOCATION_LENGTH = 100;

    @Autowired
    private EmployerRepository repo;

    public Employer addEmployer(Employer employer) {
        if (employer.getCompanyNameDb() == null || employer.getCompanyNameDb().isBlank()) {
            employer.setCompanyNameDb(employer.getCompanyName());
        }
        if (employer.getCompanyDescriptionDb() == null) {
            employer.setCompanyDescriptionDb(employer.getCompanyDescription());
        }
        if (employer.getLocation() == null || employer.getLocation().trim().isEmpty()) {
            employer.setLocation(DEFAULT_LOCATION);
        }
        validateEmployerFields(employer);
        return repo.save(employer);
    }

    public List<Employer> getAllEmployers() {
        return repo.findAll();
    }

    public Optional<Employer> getEmployerById(Long id) {
        return repo.findById(id);
    }

    public Optional<Employer> getEmployerByUserId(Long userId) {
        if (userId == null) {
            return Optional.empty();
        }
        return repo.findFirstByUserIDOrderByEmployerIDAsc(userId);
    }

    @Transactional
    public Employer ensureEmployerProfile(User user) {
        if (user == null || user.getId() == null) {
            return null;
        }
        if (user.getRole() == null
                || !"EMPLOYER".equalsIgnoreCase(user.getRole().trim())) {
            return null;
        }

        Long userId = user.getId().longValue();
        Optional<Employer> existing =
                repo.findFirstByUserIDOrderByEmployerIDAsc(userId);
        if (existing.isPresent()) {
            return existing.get();
        }

        String companyName = (user.getName() != null && !user.getName().trim().isEmpty())
                ? user.getName().trim()
                : (user.getEmail() != null ? user.getEmail().trim() : "");

        Employer profile = new Employer(userId, companyName, null, DEFAULT_LOCATION);
        profile.setCompanyNameDb(companyName);
        profile.setCompanyDescriptionDb(null);

        validateEmployerFields(profile);
        return repo.save(profile);
    }

    public void validateEmployerFields(Employer employer) {
        if (employer == null) {
            throw new IllegalArgumentException("Employer details are required");
        }
        if (employer.getUserID() == null) {
            throw new IllegalArgumentException("Employer userid is required");
        }
        if (employer.getCompanyName() == null || employer.getCompanyName().trim().isEmpty()) {
            throw new IllegalArgumentException("CompanyName is required");
        }
        if (employer.getCompanyName().length() > MAX_COMPANY_NAME_LENGTH) {
            throw new IllegalArgumentException(
                    "CompanyName exceeds maximum length of " + MAX_COMPANY_NAME_LENGTH);
        }
        if (employer.getCompanyNameDb() == null || employer.getCompanyNameDb().trim().isEmpty()) {
            throw new IllegalArgumentException("company_name is required");
        }
        if (employer.getCompanyNameDb().length() > MAX_COMPANY_NAME_LENGTH) {
            throw new IllegalArgumentException(
                    "company_name exceeds maximum length of " + MAX_COMPANY_NAME_LENGTH);
        }
        if (employer.getCompanyDescription() != null
                && employer.getCompanyDescription().length() > MAX_COMPANY_DESCRIPTION_LEGACY_LENGTH) {
            throw new IllegalArgumentException(
                    "CompanyDescription exceeds maximum length of "
                            + MAX_COMPANY_DESCRIPTION_LEGACY_LENGTH);
        }
        if (employer.getCompanyDescriptionDb() != null
                && employer.getCompanyDescriptionDb().length() > MAX_COMPANY_DESCRIPTION_LENGTH) {
            throw new IllegalArgumentException(
                    "company_description exceeds maximum length of "
                            + MAX_COMPANY_DESCRIPTION_LENGTH);
        }
        if (employer.getLocation() == null || employer.getLocation().trim().isEmpty()) {
            throw new IllegalArgumentException("location is required");
        }
        if (employer.getLocation().length() > MAX_LOCATION_LENGTH) {
            throw new IllegalArgumentException(
                    "location exceeds maximum length of " + MAX_LOCATION_LENGTH);
        }
    }

    public void deleteEmployer(Long id) {
        repo.deleteById(id);
    }
}
