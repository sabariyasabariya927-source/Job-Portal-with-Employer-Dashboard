package com.jobportal.backend;

import java.lang.reflect.Field;
import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

import com.jobportal.backend.controller.JobController;
import com.jobportal.backend.controller.UserController;
import com.jobportal.backend.entity.Employer;
import com.jobportal.backend.entity.Job;
import com.jobportal.backend.entity.JobSeeker;
import com.jobportal.backend.entity.User;
import com.jobportal.backend.repository.EmployerRepository;
import com.jobportal.backend.repository.JobRepository;
import com.jobportal.backend.repository.JobSeekerRepository;
import com.jobportal.backend.repository.UserRepository;
import com.jobportal.backend.security.AuthPrincipal;
import com.jobportal.backend.security.JwtService;
import com.jobportal.backend.service.EmailService;
import com.jobportal.backend.service.EmployerService;
import com.jobportal.backend.service.JobSeekerService;
import com.jobportal.backend.service.JobService;
import com.jobportal.backend.service.PasswordService;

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

class RegistrationAndWorkflowTest {

    private Map<Integer, User> users;
    private List<JobSeeker> seekers;
    private UserRepository userRepo;
    private EmailService emailService;
    private UserController userController;

    @BeforeEach
    void setUp() throws Exception {
        users = new LinkedHashMap<>();
        AtomicInteger userSeq = new AtomicInteger(100);
        userRepo = mock(UserRepository.class);
        when(userRepo.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            if (u.getId() == null) u.setId(userSeq.getAndIncrement());
            users.put(u.getId(), u);
            return u;
        });
        when(userRepo.findById(anyInt()))
                .thenAnswer(inv -> Optional.ofNullable(users.get(inv.<Integer>getArgument(0))));
        when(userRepo.findByEmail(anyString())).thenAnswer(inv -> {
            String e = inv.getArgument(0);
            return users.values().stream().filter(u -> e.equals(u.getEmail())).findFirst();
        });
        when(userRepo.findByVerificationToken(anyString())).thenAnswer(inv -> {
            String t = inv.getArgument(0);
            return users.values().stream().filter(u -> t.equals(u.getVerificationToken())).findFirst();
        });

        seekers = new ArrayList<>();
        AtomicLong seekerSeq = new AtomicLong(1);
        JobSeekerRepository seekerRepo = mock(JobSeekerRepository.class);
        when(seekerRepo.save(any(JobSeeker.class))).thenAnswer(inv -> {
            JobSeeker s = inv.getArgument(0);
            if (s.getSeekerID() == null) s.setSeekerID(seekerSeq.getAndIncrement());
            seekers.add(s);
            return s;
        });
        when(seekerRepo.findFirstByUserIDOrderBySeekerIDAsc(anyLong())).thenAnswer(inv ->
                seekers.stream().filter(s -> Objects.equals(s.getUserID(), inv.<Long>getArgument(0)))
                        .min(Comparator.comparing(JobSeeker::getSeekerID)));

        List<Employer> employers = new ArrayList<>();
        AtomicLong empSeq = new AtomicLong(1);
        EmployerRepository empRepo = mock(EmployerRepository.class);
        when(empRepo.save(any(Employer.class))).thenAnswer(inv -> {
            Employer e = inv.getArgument(0);
            if (e.getEmployerID() == null) e.setEmployerID(empSeq.getAndIncrement());
            employers.add(e);
            return e;
        });
        when(empRepo.findFirstByUserIDOrderByEmployerIDAsc(anyLong())).thenAnswer(inv ->
                employers.stream().filter(e -> Objects.equals(e.getUserID(), inv.<Long>getArgument(0)))
                        .min(Comparator.comparing(Employer::getEmployerID)));

        JobSeekerService seekerService = new JobSeekerService();
        inject(seekerService, "repo", seekerRepo);
        EmployerService empService = new EmployerService();
        inject(empService, "repo", empRepo);

        emailService = mock(EmailService.class);
        PasswordService passwordService = new PasswordService();
        JwtService jwtService = new JwtService("test-secret-key-at-least-32-characters-long-123456", 3600);

        userController = new UserController();
        inject(userController, "frontendUrl", "https://magenta-platypus-752473.netlify.app");
        inject(userController, "userRepository", userRepo);
        inject(userController, "emailService", emailService);
        inject(userController, "passwordService", passwordService);
        inject(userController, "jobSeekerService", seekerService);
        inject(userController, "employerService", empService);
        inject(userController, "jwtService", jwtService);
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @SuppressWarnings("unchecked")
    void registrationHandlesEmailSuccessFailureDuplicateResendAndAdminVerify() {
        User okUser = new User();
        okUser.setName("Student One");
        okUser.setEmail("student1@example.com");
        okUser.setPassword("Password123!");
        okUser.setRole("JOB_SEEKER");

        ResponseEntity<?> r1 = userController.registerUser(okUser);
        Map<String, Object> b1 = (Map<String, Object>) r1.getBody();
        assertEquals(200, r1.getStatusCode().value());
        assertEquals(Boolean.TRUE, b1.get("success"));
        assertEquals(Boolean.TRUE, b1.get("emailSent"));
        assertEquals(Boolean.FALSE, b1.get("verified"));
        assertEquals(1, seekers.size());

        // Email failure must save safely without blocking or faking verification
        doThrow(new RuntimeException("Resend 403 sandbox")).when(emailService)
                .sendVerificationEmail(eq("student2@example.com"), anyString());
        User failMailUser = new User();
        failMailUser.setName("Student Two");
        failMailUser.setEmail("student2@example.com");
        failMailUser.setPassword("Password123!");
        failMailUser.setRole("JOBSEEKER");

        ResponseEntity<?> r2 = userController.registerUser(failMailUser);
        Map<String, Object> b2 = (Map<String, Object>) r2.getBody();
        String msg2 = String.valueOf(b2.get("message"));
        assertEquals(200, r2.getStatusCode().value());
        assertEquals(Boolean.TRUE, b2.get("success"));
        assertEquals(Boolean.FALSE, b2.get("emailSent"));
        assertEquals(Boolean.FALSE, b2.get("verified"));
        assertTrue(userRepo.findByEmail("student2@example.com").isPresent());
        assertFalse(userRepo.findByEmail("student2@example.com").get().isVerified());
        assertEquals(2, seekers.size());
        assertFalse(msg2.contains("Unable to send verification email"));
        assertFalse(msg2.contains("Resend 403"));

        // Duplicate unverified registration -> 409 needsVerification=true
        User dupReq = new User();
        dupReq.setName("Student Two");
        dupReq.setEmail("student2@example.com");
        dupReq.setPassword("Password123!");
        dupReq.setRole("JOBSEEKER");
        ResponseEntity<?> r3 = userController.registerUser(dupReq);
        Map<String, Object> b3 = (Map<String, Object>) r3.getBody();
        assertEquals(409, r3.getStatusCode().value());
        assertEquals(Boolean.TRUE, b3.get("needsVerification"));
        assertEquals(2, users.size());
        assertEquals(2, seekers.size());

        // Login while unverified -> 403
        User loginUnv = new User();
        loginUnv.setEmail("student2@example.com");
        loginUnv.setPassword("Password123!");
        ResponseEntity<?> r4 = userController.loginUser(loginUnv);
        Map<String, Object> b4 = (Map<String, Object>) r4.getBody();
        assertEquals(403, r4.getStatusCode().value());
        assertEquals(Boolean.TRUE, b4.get("needsVerification"));

        // Resend failure -> honest emailSent=false
        ResponseEntity<?> r5 = userController.resendVerification(Map.of("email", "student2@example.com"));
        Map<String, Object> b5 = (Map<String, Object>) r5.getBody();
        assertEquals(200, r5.getStatusCode().value());
        assertEquals(Boolean.FALSE, b5.get("emailSent"));
        assertEquals(Boolean.FALSE, b5.get("success"));

        // Resend success -> emailSent=true
        doNothing().when(emailService).sendVerificationEmail(eq("student2@example.com"), anyString());
        ResponseEntity<?> r6 = userController.resendVerification(Map.of("email", "student2@example.com"));
        Map<String, Object> b6 = (Map<String, Object>) r6.getBody();
        assertEquals(200, r6.getStatusCode().value());
        assertEquals(Boolean.TRUE, b6.get("emailSent"));

        // Admin verify -> verified=true, token cleared, login succeeds with JWT
        Integer s2Id = userRepo.findByEmail("student2@example.com").get().getId();
        ResponseEntity<?> r7 = userController.verifyUserByAdmin(s2Id);
        assertEquals(200, r7.getStatusCode().value());
        assertTrue(userRepo.findByEmail("student2@example.com").get().isVerified());
        assertNull(userRepo.findByEmail("student2@example.com").get().getVerificationToken());

        ResponseEntity<?> r7Login = userController.loginUser(loginUnv);
        Map<String, Object> b7Login = (Map<String, Object>) r7Login.getBody();
        assertEquals(200, r7Login.getStatusCode().value());
        assertNotNull(b7Login.get("token"));
        assertEquals(2, seekers.size());

        // Duplicate verified registration -> 409 alreadyVerified=true
        ResponseEntity<?> r8 = userController.registerUser(dupReq);
        Map<String, Object> b8 = (Map<String, Object>) r8.getBody();
        assertEquals(409, r8.getStatusCode().value());
        assertEquals(Boolean.TRUE, b8.get("alreadyVerified"));

        // Invalid verification token redirects cleanly
        ResponseEntity<?> r9 = userController.verifyEmail("bad-token-xyz");
        assertEquals(302, r9.getStatusCode().value());
        assertTrue(String.valueOf(r9.getHeaders().getLocation()).endsWith("/?verified=invalid"));

        // Password reset email failure clears token & returns friendly response
        doThrow(new RuntimeException("Resend down")).when(emailService)
                .sendPasswordResetEmail(eq("student2@example.com"), anyString());
        ResponseEntity<?> r10 = userController.forgotPassword(Map.of("email", "student2@example.com"));
        Map<String, Object> b10 = (Map<String, Object>) r10.getBody();
        assertEquals(200, r10.getStatusCode().value());
        assertEquals(Boolean.FALSE, b10.get("emailSent"));
        assertNull(userRepo.findByEmail("student2@example.com").get().getPasswordResetToken());
    }

    @Test
    void jobControllerUpdatesExistingJobAndReturns404WhenMissing() throws Exception {
        Map<Integer, Job> jobStore = new LinkedHashMap<>();
        Job existingJob = new Job(1, 1L, "Old Title", "Old desc", "Chennai", 40000.0, "Full Time");
        existingJob.setJobID(10);
        jobStore.put(10, existingJob);

        JobRepository jobRepo = mock(JobRepository.class);
        when(jobRepo.findById(anyInt()))
                .thenAnswer(inv -> Optional.ofNullable(jobStore.get(inv.<Integer>getArgument(0))));
        when(jobRepo.save(any(Job.class))).thenAnswer(inv -> inv.getArgument(0));

        JobService jobService = new JobService();
        inject(jobService, "repo", jobRepo);
        JobController jobController = new JobController();
        inject(jobController, "service", jobService);

        AuthPrincipal admin = new AuthPrincipal(1, "admin@example.com", "ADMIN", null);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(admin, null,
                        List.of(new SimpleGrantedAuthority("ROLE_ADMIN"))));

        Job patch = new Job(1, 2L, "New Title", "New desc", "Bangalore", 55000.0, "Internship");
        ResponseEntity<?> jOk = jobController.updateJob(10, patch);
        ResponseEntity<?> j404 = jobController.updateJob(999, patch);

        assertEquals(200, jOk.getStatusCode().value());
        assertEquals("New Title", existingJob.getTitle());
        assertEquals(Long.valueOf(2L), existingJob.getCategoryID());
        assertEquals(404, j404.getStatusCode().value());
    }

    private static void inject(Object target, String name, Object val) throws Exception {
        Field f = target.getClass().getDeclaredField(name);
        f.setAccessible(true);
        f.set(target, val);
    }
}
