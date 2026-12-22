
package com.jobportal.backend.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "Categories")
public class Category {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "categoryID")
    private Long categoryID;

    @Column(name = "categoryName", nullable = false)
    private String categoryName;

    @Column(name = "category_name", nullable = false)
    private String categoryNameDb;

    public Category() {}

    public Category(String categoryName) {
        this.categoryName = categoryName;
        this.categoryNameDb = categoryName;
    }

    public Long getCategoryID() {
        return categoryID;
    }

    public void setCategoryID(Long categoryID) {
        this.categoryID = categoryID;
    }

    public String getCategoryName() {
        return categoryName;
    }

    public void setCategoryName(String categoryName) {
        this.categoryName = categoryName;
        this.categoryNameDb = categoryName;
    }

    public String getCategoryNameDb() {
        return categoryNameDb;
    }

    public void setCategoryNameDb(String categoryNameDb) {
        this.categoryNameDb = categoryNameDb;
    }
}
