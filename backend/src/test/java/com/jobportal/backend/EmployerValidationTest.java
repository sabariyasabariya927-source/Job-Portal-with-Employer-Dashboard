package com.jobportal.backend;

import java.lang.reflect.Field;
import java.util.Optional;

import com.jobportal.backend.entity.Employer;
import com.jobportal.backend.entity.User;
import com.jobportal.backend.repository.EmployerRepository;
import com.jobportal.backend.service.EmployerService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class EmployerValidationTest {

    private EmployerRepository repo;
    private EmployerService service;

    @BeforeEach
    void setUp() throws Exception {
        repo = mock(EmployerRepository.class);
        service = new EmployerService();
        Field f = EmployerService.class.getDeclaredField("repo");
        f.setAccessible(true);
        f.set(service, repo);
    }

    @Test
    void ensureEmployerProfilePopulatesBothCompanyNameColumnsAndIsIdempotent() {
        User empUser = new User();
        empUser.setId(55);
        empUser.setName("Acme Corp");
        empUser.setEmail("hr@acme.example");
        empUser.setRole("EMPLOYER");

        when(repo.findFirstByUserIDOrderByEmployerIDAsc(55L)).thenReturn(Optional.empty());
        when(repo.save(any(Employer.class))).thenAnswer(inv -> {
            Employer e = inv.getArgument(0);
            e.setEmployerID(99L);
            return e;
        });

        Employer created = service.ensureEmployerProfile(empUser);
        assertNotNull(created);
        assertEquals(Long.valueOf(99L), created.getEmployerID());
        assertEquals("Acme Corp", created.getCompanyName());
        assertEquals("Acme Corp", created.getCompanyNameDb());
        assertEquals("Not specified", created.getLocation());

        // Second call reuses existing row instead of duplicating
        when(repo.findFirstByUserIDOrderByEmployerIDAsc(55L)).thenReturn(Optional.of(created));
        Employer reused = service.ensureEmployerProfile(empUser);
        assertSame(created, reused);
        verify(repo, times(1)).save(any(Employer.class));
    }

    @Test
    void validateEmployerFieldsRejectsOversizedColumnsAndMissingUser() {
        Employer missingUser = new Employer(null, "Acme", "Desc", "Chennai");
        missingUser.setCompanyNameDb("Acme");
        assertThrows(IllegalArgumentException.class, () -> service.validateEmployerFields(missingUser));

        Employer longName = new Employer(1L, "A".repeat(151), "Desc", "Chennai");
        longName.setCompanyNameDb("A".repeat(151));
        assertThrows(IllegalArgumentException.class, () -> service.validateEmployerFields(longName));

        Employer longLegacyDesc = new Employer(1L, "Acme", "D".repeat(256), "Chennai");
        longLegacyDesc.setCompanyNameDb("Acme");
        assertThrows(IllegalArgumentException.class, () -> service.validateEmployerFields(longLegacyDesc));

        Employer longLocation = new Employer(1L, "Acme", "Desc", "L".repeat(101));
        longLocation.setCompanyNameDb("Acme");
        assertThrows(IllegalArgumentException.class, () -> service.validateEmployerFields(longLocation));
    }
}
