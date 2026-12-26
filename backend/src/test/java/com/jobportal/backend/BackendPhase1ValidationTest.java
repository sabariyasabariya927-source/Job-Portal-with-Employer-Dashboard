package com.jobportal.backend;

import java.lang.reflect.Field;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Optional;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.jobportal.backend.controller.ApplicationController;
import com.jobportal.backend.controller.CategoryController;
import com.jobportal.backend.controller.JobController;
import com.jobportal.backend.controller.JobSeekerController;
import com.jobportal.backend.controller.ResumeController;
import com.jobportal.backend.entity.Application;
import com.jobportal.backend.entity.Category;
import com.jobportal.backend.entity.Job;
import com.jobportal.backend.entity.JobSeeker;
import com.jobportal.backend.entity.Resume;
import com.jobportal.backend.entity.User;
import com.jobportal.backend.repository.JobRepository;
import com.jobportal.backend.security.AuthPrincipal;
import com.jobportal.backend.service.ApplicationService;
import com.jobportal.backend.service.CategoryService;
import com.jobportal.backend.service.JobSeekerService;
import com.jobportal.backend.service.JobService;
import com.jobportal.backend.service.ResumeService;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import com.jobportal.backend.controller.GlobalExceptionHandler;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class BackendPhase1ValidationTest {

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void applicationRejectsInvalidStatusAndMissingJob() throws Exception {
        Application a1 = new Application(1L, 301L, 501L, "Applied");
        a1.setApplicationID(1001L);

        Job j1 = new Job(101, 1L, "Java Dev", "d", "Chennai", 50000.0, "Full Time");
        j1.setJobID(1);

        JobService jobService = mock(JobService.class);
        when(jobService.getJobById(1)).thenReturn(Optional.of(j1));
        when(jobService.getJobById(999)).thenReturn(Optional.empty());

        ApplicationService appService = mock(ApplicationService.class);
        when(appService.getApplicationById(1001L)).thenReturn(Optional.of(a1));
        when(appService.updateStatus(eq(1001L), anyString())).thenAnswer(inv -> {
            a1.setStatus(inv.getArgument(1));
            return a1;
        });

        ResumeService resumeService = mock(ResumeService.class);

        ApplicationController ctrl = new ApplicationController();
        inject(ctrl, "service", appService);
        inject(ctrl, "jobService", jobService);
        inject(ctrl, "resumeService", resumeService);

        setPrincipal(new AuthPrincipal(10, "emp@example.com", "EMPLOYER", 101L));
        assertEquals(400, ctrl.updateStatus(1001L, "HackedStatus").getStatusCode().value());
        assertEquals(200, ctrl.updateStatus(1001L, "\"shortlisted\"").getStatusCode().value());
        assertEquals("Shortlisted", a1.getStatus());

        setPrincipal(new AuthPrincipal(30, "s1@example.com", "JOBSEEKER", 301L));
        assertEquals(400, ctrl.addApplication(new Application(null, 301L, null, "Applied")).getStatusCode().value());
        assertEquals(404, ctrl.addApplication(new Application(999L, 301L, null, "Applied")).getStatusCode().value());
    }

    @Test
    void resumeServiceValidatesPdfMagicBytesAndStrictEmployerPrivacy() throws Exception {
        ResumeService resumeService = new ResumeService();

        MockMultipartFile fakePdf = new MockMultipartFile(
                "file", "evil.pdf", "application/pdf", "<html>not a pdf</html>".getBytes(StandardCharsets.UTF_8));
        MockMultipartFile htmlMimePdf = new MockMultipartFile(
                "file", "doc.pdf", "text/html", "%PDF-1.4\n...".getBytes(StandardCharsets.UTF_8));
        MockMultipartFile realPdf = new MockMultipartFile(
                "file", "cv.pdf", "application/pdf", "%PDF-1.7\n1 0 obj".getBytes(StandardCharsets.UTF_8));

        assertFalse(resumeService.isValidPdf(fakePdf));
        assertFalse(resumeService.isValidPdf(htmlMimePdf));
        assertTrue(resumeService.isValidPdf(realPdf));

        // Strict privacy: seeker 301 has resume 501 (submitted) and 502 (NOT submitted)
        Resume submitted = new Resume(301L, "/uploads/resumes/a.pdf", "Java", "BE", "Fresher");
        submitted.setResumeID(501L);
        Resume unsubmitted = new Resume(301L, "/uploads/resumes/b.pdf", "Secret", "BE", "Private");
        unsubmitted.setResumeID(502L);

        Job j1 = new Job(101, 1L, "Java Dev", "d", "Chennai", 50000.0, "Full Time");
        j1.setJobID(1);
        Application a1 = new Application(1L, 301L, 501L, "Applied");

        ResumeService mockResSvc = mock(ResumeService.class);
        when(mockResSvc.getAllResumes()).thenReturn(List.of(submitted, unsubmitted));
        when(mockResSvc.getResumeById(501L)).thenReturn(Optional.of(submitted));
        when(mockResSvc.getResumeById(502L)).thenReturn(Optional.of(unsubmitted));

        JobService jobService = mock(JobService.class);
        when(jobService.getAllJobs()).thenReturn(List.of(j1));

        ApplicationService appService = mock(ApplicationService.class);
        when(appService.getAllApplications()).thenReturn(List.of(a1));

        ResumeController resCtrl = new ResumeController();
        inject(resCtrl, "service", mockResSvc);
        inject(resCtrl, "jobService", jobService);
        inject(resCtrl, "applicationService", appService);

        setPrincipal(new AuthPrincipal(10, "emp@example.com", "EMPLOYER", 101L));
        List<?> visible = (List<?>) resCtrl.getAllResumes().getBody();
        assertEquals(1, visible.size());
        assertEquals(200, resCtrl.getResumeById(501L).getStatusCode().value());
        assertEquals(403, resCtrl.getResumeById(502L).getStatusCode().value());
    }

    @Test
    void jobSeekerControllerScopesEmployersToOwnApplicants() throws Exception {
        JobSeeker applicant = new JobSeeker(30L, "Applicant", "a@example.com");
        applicant.setSeekerID(301L);
        JobSeeker stranger = new JobSeeker(31L, "Stranger", "b@example.com");
        stranger.setSeekerID(302L);

        Job j1 = new Job(101, 1L, "Java Dev", "d", "Chennai", 50000.0, "Full Time");
        j1.setJobID(1);
        Application a1 = new Application(1L, 301L, 501L, "Applied");

        JobSeekerService seekerService = mock(JobSeekerService.class);
        when(seekerService.getAllJobSeekers()).thenReturn(List.of(applicant, stranger));
        when(seekerService.getJobSeekerById(301L)).thenReturn(Optional.of(applicant));
        when(seekerService.getJobSeekerById(302L)).thenReturn(Optional.of(stranger));

        JobService jobService = mock(JobService.class);
        when(jobService.getAllJobs()).thenReturn(List.of(j1));

        ApplicationService appService = mock(ApplicationService.class);
        when(appService.getAllApplications()).thenReturn(List.of(a1));

        JobSeekerController ctrl = new JobSeekerController();
        inject(ctrl, "service", seekerService);
        inject(ctrl, "jobService", jobService);
        inject(ctrl, "applicationService", appService);

        setPrincipal(new AuthPrincipal(10, "emp@example.com", "EMPLOYER", 101L));
        assertEquals(1, ((List<?>) ctrl.getAllJobSeekers().getBody()).size());
        assertEquals(200, ctrl.getJobSeekerById(301L).getStatusCode().value());
        assertEquals(403, ctrl.getJobSeekerById(302L).getStatusCode().value());
    }

    @Test
    void jobServiceAndControllersValidateFieldsAndReturn404() throws Exception {
        JobRepository jobRepo = mock(JobRepository.class);
        when(jobRepo.findById(99)).thenReturn(Optional.empty());
        JobService jobService = new JobService();
        inject(jobService, "repo", jobRepo);

        assertThrows(IllegalArgumentException.class,
                () -> jobService.addJob(new Job(1, 1L, "", "desc", "Chennai", 100.0, "Full Time")));
        assertThrows(IllegalArgumentException.class,
                () -> jobService.addJob(new Job(1, 1L, "Dev", "desc", "Chennai", -5.0, "Full Time")));

        JobController jobCtrl = new JobController();
        inject(jobCtrl, "service", jobService);
        assertEquals(404, jobCtrl.getJobById(99).getStatusCode().value());

        CategoryService catSvc = mock(CategoryService.class);
        when(catSvc.getCategoryById(99L)).thenReturn(Optional.empty());
        CategoryController catCtrl = new CategoryController();
        inject(catCtrl, "service", catSvc);
        assertEquals(400, catCtrl.addCategory(new Category("   ")).getStatusCode().value());
        assertEquals(404, catCtrl.getCategoryById(99L).getStatusCode().value());
        assertEquals(404, catCtrl.deleteCategory(99L).getStatusCode().value());
    }

    @Test
    void userEntityHidesSecretsOnSerializationAndKeepsPasswordWritable() throws Exception {
        ObjectMapper mapper = new ObjectMapper();
        User u = mapper.readValue("{\"name\":\"Test\",\"email\":\"t@example.com\",\"password\":\"Secret123!\"}", User.class);
        assertEquals("Secret123!", u.getPassword());

        u.setVerificationToken("tok-1");
        u.setPasswordResetToken("rst-1");
        String json = mapper.writeValueAsString(u);
        assertFalse(json.contains("Secret123!"));
        assertFalse(json.contains("tok-1"));
        assertFalse(json.contains("rst-1"));
        assertTrue(json.contains("t@example.com"));
    }

    @Test
    void globalExceptionHandlerCoversConflictAccessDeniedAndFallback() {
        GlobalExceptionHandler handler = new GlobalExceptionHandler();
        assertEquals(409, handler.handleDataIntegrity(new DataIntegrityViolationException("dup")).getStatusCode().value());
        assertEquals(403, handler.handleAccessDenied(new AccessDeniedException("denied")).getStatusCode().value());
        assertEquals(500, handler.handleUnexpected(new RuntimeException("boom")).getStatusCode().value());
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
