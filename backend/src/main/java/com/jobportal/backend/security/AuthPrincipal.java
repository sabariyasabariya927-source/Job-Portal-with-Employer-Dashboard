package com.jobportal.backend.security;

public class AuthPrincipal {

    private final Integer userId;
    private final String email;
    private final String role;
    private final Long profileId;

    public AuthPrincipal(Integer userId, String email, String role, Long profileId) {
        this.userId = userId;
        this.email = email;
        this.role = role != null ? role.trim().toUpperCase() : "";
        this.profileId = profileId;
    }

    public Integer getUserId() {
        return userId;
    }

    public String getEmail() {
        return email;
    }

    public String getRole() {
        return role;
    }

    public Long getProfileId() {
        return profileId;
    }

    public boolean isAdmin() {
        return "ADMIN".equals(role);
    }

    public boolean isEmployer() {
        return "EMPLOYER".equals(role);
    }

    public boolean isJobSeeker() {
        return "JOBSEEKER".equals(role);
    }
}
