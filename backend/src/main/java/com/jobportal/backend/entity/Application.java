package com.jobportal.backend.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "applications")
public class Application {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "applicationid")
    private Long applicationID;

    @Column(name = "jobid")
    private Long jobID;

    @Column(name = "seekerid")
    private Long seekerID;

    @Column(name = "resumeid")
    private Long resumeID;

    @Column(name = "status", length = 50)
    private String status = "Applied";

    @Column(name = "applied_date")
    private LocalDateTime appliedDate = LocalDateTime.now();

    public Application() {
    }

    public Application(Long jobID, Long seekerID, Long resumeID, String status) {
        this.jobID = jobID;
        this.seekerID = seekerID;
        this.resumeID = resumeID;
        this.status = status;
    }

    public Long getApplicationID() {
        return applicationID;
    }

    public void setApplicationID(Long applicationID) {
        this.applicationID = applicationID;
    }

    public Long getJobID() {
        return jobID;
    }

    public void setJobID(Long jobID) {
        this.jobID = jobID;
    }

    public Long getSeekerID() {
        return seekerID;
    }

    public void setSeekerID(Long seekerID) {
        this.seekerID = seekerID;
    }

    public Long getResumeID() {
        return resumeID;
    }

    public void setResumeID(Long resumeID) {
        this.resumeID = resumeID;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public LocalDateTime getAppliedDate() {
        return appliedDate;
    }

    public void setAppliedDate(LocalDateTime appliedDate) {
        this.appliedDate = appliedDate;
    }
}
