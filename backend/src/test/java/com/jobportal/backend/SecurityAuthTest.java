package com.jobportal.backend;

import java.lang.reflect.Field;
import java.util.*;

import com.jobportal.backend.controller.ApplicationController;
import com.jobportal.backend.controller.JobController;
import com.jobportal.backend.controller.ResumeController;
import com.jobportal.backend.entity.Application;
import com.jobportal.backend.entity.Job;
import com.jobportal.backend.entity.Resume;
import com.jobportal.backend.security.AuthPrincipal;
import com.jobportal.backend.security.JwtService;
import com.jobportal.backend.service.ApplicationService;
import com.jobportal.backend.service.JobService;
import com.jobportal.backend.service.ResumeService;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class SecurityAuthTest {

    private static final String TEST_SECRET = "test-secret-key-at-least-32-characters-long-123456";

    private AuthPrincipal admin;
    private AuthPrincipal emp1;
    private AuthPrincipal seeker1;

    private Job j1;
    private JobController jobCtrl;
    private ApplicationController appCtrl;
    private ResumeController resCtrl;

    @BeforeEach
    void setUp() throws Exception {
        admin = new AuthPrincipal(1, "admin@example.com", "ADMIN", null);
        emp1 = new AuthPrincipal(10, "emp1@example.com", "EMPLOYER", 101L);
        seeker1 = new AuthPrincipal(30, "s1@example.com", "JOBSEEKER", 301L);

        Map<Integer, Job> jobMap = new LinkedHashMap<>();
        j1 = new Job(101, 1L, "Java Dev", "desc", "Chennai", 50000.0, "Full Time");
        j1.setJobID(1);
        Job j2 = new Job(202, 1L, "Python Dev", "desc", "Delhi", 60000.0, "Full Time");
        j2.setJobID(2);
        jobMap.put(1, j1);
        jobMap.put(2, j2);

        JobService jobService = mock(JobService.class);
        when(jobService.getAllJobs()).thenAnswer(inv -> new ArrayList<>(jobMap.values()));
        when(jobService.getJobById(anyInt()))
                .thenAnswer(inv -> Optional.ofNullable(jobMap.get(inv.<Integer>getArgument(0))));
        when(jobService.addJob(any(Job.class))).thenAnswer(inv -> inv.getArgument(0));
        when(jobService.updateJob(anyInt(), any(Job.class)))
                .thenAnswer(inv -> Optional.ofNullable(inv.getArgument(1)));

        jobCtrl = new JobController();
        inject(jobCtrl, "service", jobService);

        Resume r1 = new Resume(301L, "/uploads/resumes/a.pdf", "Java", "BE", "Fresher");
        r1.setResumeID(501L);
        Resume r2 = new Resume(402L, "/uploads/resumes/b.pdf", "Python", "BTech", "1y");
        r2.setResumeID(502L);

        ResumeService resumeService = mock(ResumeService.class);
        when(resumeService.getAllResumes()).thenReturn(List.of(r1, r2));
        when(resumeService.getResumeById(501L)).thenReturn(Optional.of(r1));
        when(resumeService.getResumeById(502L)).thenReturn(Optional.of(r2));

        Application a1 = new Application(1L, 301L, 501L, "Applied");
        a1.setApplicationID(1001L);
        Application a2 = new Application(2L, 402L, 502L, "Applied");
        a2.setApplicationID(1002L);

        ApplicationService appService = mock(ApplicationService.class);
        when(appService.getAllApplications()).thenReturn(List.of(a1, a2));
        when(appService.getApplicationById(1001L)).thenReturn(Optional.of(a1));
        when(appService.getApplicationById(1002L)).thenReturn(Optional.of(a2));
        when(appService.existsByJobIdAndSeekerId(1L, 301L)).thenReturn(true);
        when(appService.updateStatus(anyLong(), anyString())).thenAnswer(inv -> {
            a1.setStatus(inv.getArgument(1));
            return a1;
        });

        appCtrl = new ApplicationController();
        inject(appCtrl, "service", appService);
        inject(appCtrl, "jobService", jobService);
        inject(appCtrl, "resumeService", resumeService);

        resCtrl = new ResumeController();
        inject(resCtrl, "service", resumeService);
        inject(resCtrl, "applicationService", appService);
        inject(resCtrl, "jobService", jobService);
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void jwtGeneratesValidatesAndRejectsForgery() throws InterruptedException {
        JwtService jwt = new JwtService(TEST_SECRET, 3600);
        String tok = jwt.generateToken(240001, "rahul@example.com", "JOBSEEKER", 501L);
        AuthPrincipal p = jwt.parseAndValidate(tok);

        assertNotNull(p);
        assertEquals(240001, p.getUserId());
        assertEquals("rahul@example.com", p.getEmail());
        assertEquals("JOBSEEKER", p.getRole());
        assertEquals(Long.valueOf(501L), p.getProfileId());

        String[] parts = tok.split("\\.");
        String tampered = parts[0] + "." + parts[1] + ".AAAA" + parts[2].substring(4);
        assertNull(jwt.parseAndValidate(tampered));

        JwtService otherKeyJwt = new JwtService("another-different-secret-key-at-least-32-chars-xyz", 3600);
        assertNull(otherKeyJwt.parseAndValidate(tok));

        String noneAlg = Base64.getUrlEncoder().withoutPadding()
                .encodeToString("{\"alg\":\"none\",\"typ\":\"JWT\"}".getBytes())
                + "." + parts[1] + "." + parts[2];
        assertNull(jwt.parseAndValidate(noneAlg));

        JwtService expiredJwt = new JwtService(TEST_SECRET, 1);
        String shortTok = expiredJwt.generateToken(1, "a@b.com", "ADMIN", null);
        Thread.sleep(1100);
        assertNull(expiredJwt.parseAndValidate(shortTok));
    }

    @Test
    void jobControllerEnforcesEmployerOwnershipAndRoles() {
        setPrincipal(emp1);
        Job spoof = new Job(202, 1L, "Spoofed Job", "d", "Chennai", 1000.0, "Full Time");
        ResponseEntity<?> addJobRes = jobCtrl.addJob(spoof);
        assertEquals(200, addJobRes.getStatusCode().value());
        assertEquals(Integer.valueOf(101), spoof.getEmployerID());

        assertEquals(403, jobCtrl.updateJob(2, new Job()).getStatusCode().value());
        assertEquals(403, jobCtrl.deleteJob(2).getStatusCode().value());
        assertEquals(200, jobCtrl.updateJob(1, j1).getStatusCode().value());

        setPrincipal(seeker1);
        assertEquals(403, jobCtrl.addJob(new Job()).getStatusCode().value());
        assertEquals(403, jobCtrl.deleteJob(1).getStatusCode().value());

        SecurityContextHolder.clearContext();
        assertEquals(401, jobCtrl.addJob(new Job()).getStatusCode().value());
    }

    @Test
    void applicationAndResumeControllersEnforceRowLevelOwnership() {
        setPrincipal(seeker1);
        assertEquals(1, ((List<?>) appCtrl.getAllApplications().getBody()).size());
        assertEquals(403, appCtrl.getApplicationById(1002L).getStatusCode().value());
        assertEquals(403, appCtrl.addApplication(new Application(2L, 301L, 502L, "Applied")).getStatusCode().value());
        assertEquals(409, appCtrl.addApplication(new Application(1L, 301L, 501L, "Applied")).getStatusCode().value());

        assertEquals(1, ((List<?>) resCtrl.getAllResumes().getBody()).size());
        assertEquals(403, resCtrl.getResumeById(502L).getStatusCode().value());
        assertEquals(403, resCtrl.deleteResume(502L).getStatusCode().value());

        setPrincipal(emp1);
        assertEquals(1, ((List<?>) appCtrl.getAllApplications().getBody()).size());
        assertEquals(403, appCtrl.updateStatus(1002L, "Shortlisted").getStatusCode().value());
        assertEquals(200, appCtrl.updateStatus(1001L, "Shortlisted").getStatusCode().value());

        assertEquals(1, ((List<?>) resCtrl.getAllResumes().getBody()).size());
        assertEquals(403, resCtrl.getResumeById(502L).getStatusCode().value());
        assertEquals(200, resCtrl.getResumeById(501L).getStatusCode().value());

        setPrincipal(admin);
        assertEquals(2, ((List<?>) appCtrl.getAllApplications().getBody()).size());
        assertEquals(2, ((List<?>) resCtrl.getAllResumes().getBody()).size());
    }

    private static void setPrincipal(AuthPrincipal p) {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(p, null,
                        List.of(new SimpleGrantedAuthority("ROLE_" + p.getRole()))));
    }

    private static void inject(Object target, String name, Object val) throws Exception {
        Field f = target.getClass().getDeclaredField(name);
        f.setAccessible(true);
        f.set(target, val);
    }
}
