
package com.jobportal.backend.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "companies")
public class Company {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "companyid")
    private Long companyID;

    @Column(name = "EmployerID", nullable = false)
    private Integer employerID;

    @Column(name = "CategoryID")
    private Long categoryID;

    @Column(name = "CompanyName", nullable = false, length = 150)
    private String companyName;

    @Column(name = "company_name", nullable = false)
    private String companyNameDb;

    @Column(name = "Description")
    private String description;

    @Column(name = "Location")
    private String location;

    @Column(name = "Website", length = 200)
    private String website;

    public Company() {}

    public Company(Integer employerID, Long categoryID, String companyName,
                   String description, String location, String website) {
        this.employerID = employerID;
        this.categoryID = categoryID;
        this.companyName = companyName;
        this.companyNameDb = companyName;
        this.description = description;
        this.location = location;
        this.website = website;
    }

    public Long getCompanyID() { return companyID; }
    public void setCompanyID(Long companyID) { this.companyID = companyID; }

    public Integer getEmployerID() { return employerID; }
    public void setEmployerID(Integer employerID) { this.employerID = employerID; }

    public Long getCategoryID() { return categoryID; }
    public void setCategoryID(Long categoryID) { this.categoryID = categoryID; }

    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) {
        this.companyName = companyName;
        this.companyNameDb = companyName;
    }

    public String getCompanyNameDb() { return companyNameDb; }
    public void setCompanyNameDb(String companyNameDb) {
        this.companyNameDb = companyNameDb;
    }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }

    public String getWebsite() { return website; }
    public void setWebsite(String website) { this.website = website; }
}
