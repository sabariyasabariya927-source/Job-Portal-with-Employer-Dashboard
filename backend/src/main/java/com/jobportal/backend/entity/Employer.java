
package com.jobportal.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "employers")
public class Employer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "EmployerID")
    private Integer employerID;

    @Column(name = "userid", nullable = false)
    private Long userID;

    @Column(name = "CompanyName", nullable = false, length = 150)
    private String companyName;

    @Column(name = "CompanyDescription")
    private String companyDescription;

    @Column(name = "Location", length = 100)
    private String location;

    @Column(name = "company_name", nullable = false)
    private String companyNameDb;

    @Column(name = "company_description")
    private String companyDescriptionDb;

    public Employer() {
    }

    public Employer(Long userID, String companyName,
                    String companyDescription, String location) {
        this.userID = userID;
        this.companyName = companyName;
        this.companyDescription = companyDescription;
        this.location = location;
        this.companyNameDb = companyName;
        this.companyDescriptionDb = companyDescription;
    }

    public Integer getEmployerID() {
        return employerID;
    }

    public void setEmployerID(Integer employerID) {
        this.employerID = employerID;
    }

    public Long getUserID() {
        return userID;
    }

    public void setUserID(Long userID) {
        this.userID = userID;
    }

    public String getCompanyName() {
        return companyName;
    }

    public void setCompanyName(String companyName) {
        this.companyName = companyName;
        this.companyNameDb = companyName;
    }

    public String getCompanyDescription() {
        return companyDescription;
    }

    public void setCompanyDescription(String companyDescription) {
        this.companyDescription = companyDescription;
        this.companyDescriptionDb = companyDescription;
    }

    public String getLocation() {
        return location;
    }

    public void setLocation(String location) {
        this.location = location;
    }

    public String getCompanyNameDb() {
        return companyNameDb;
    }

    public void setCompanyNameDb(String companyNameDb) {
        this.companyNameDb = companyNameDb;
    }

    public String getCompanyDescriptionDb() {
        return companyDescriptionDb;
    }

    public void setCompanyDescriptionDb(String companyDescriptionDb) {
        this.companyDescriptionDb = companyDescriptionDb;
    }
}
