package com.jobportal.backend;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jobportal.backend.controller.ApplicationController;
import com.jobportal.backend.controller.CategoryController;
import com.jobportal.backend.controller.CompanyController;
import com.jobportal.backend.controller.EmployerController;
import com.jobportal.backend.controller.GlobalExceptionHandler;
import com.jobportal.backend.controller.JobController;
import com.jobportal.backend.controller.JobSeekerController;
import com.jobportal.backend.controller.ResumeController;
import com.jobportal.backend.controller.UserController;
import com.jobportal.backend.entity.Application;
import com.jobportal.backend.entity.Category;
import com.jobportal.backend.entity.Company;
import com.jobportal.backend.entity.Employer;
import com.jobportal.backend.entity.Job;
import com.jobportal.backend.entity.JobSeeker;
import com.jobportal.backend.entity.Resume;
import com.jobportal.backend.entity.User;
import com.jobportal.backend.repository.ApplicationRepository;
import com.jobportal.backend.repository.CategoryRepository;
import com.jobportal.backend.repository.CompanyRepository;
import com.jobportal.backend.repository.EmployerRepository;
import com.jobportal.backend.repository.JobRepository;
import com.jobportal.backend.repository.JobSeekerRepository;
import com.jobportal.backend.repository.ResumeRepository;
import com.jobportal.backend.repository.UserRepository;
import com.jobportal.backend.security.JwtAuthenticationFilter;
import com.jobportal.backend.security.JwtService;
import com.jobportal.backend.security.SecurityConfig;
import com.jobportal.backend.service.ApplicationService;
import com.jobportal.backend.service.CategoryService;
import com.jobportal.backend.service.EmailService;
import com.jobportal.backend.service.EmployerService;
import com.jobportal.backend.service.JobSeekerService;
import com.jobportal.backend.service.JobService;
import com.jobportal.backend.service.PasswordService;
import com.jobportal.backend.service.ResumeService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.SpringBootConfiguration;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration;
import org.springframework.boot.autoconfigure.orm.jpa.HibernateJpaAutoConfiguration;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Isolated end-to-end workflow test suite (in-memory mocked repositories).
 * Does NOT connect to or modify the live TiDB Cloud database.
 */
@SpringBootTest(
        classes = Phase5WorkflowE2ETest.TestApp.class,
        properties = {
                "JWT_SECRET=phase5-e2e-test-secret-key-at-least-32-chars-abcdef",
                "jwt.expiration-seconds=3600",
                "app.frontend-url=http://localhost:3000",
                "cors.allowed-origins=http://localhost:3000"
        })
@AutoConfigureMockMvc
class Phase5WorkflowE2ETest {

    @Autowired private MockMvc mockMvc;
    @Autowired private JwtService jwtService;
    @Autowired private PasswordService passwordService;
    @Autowired private TestStore store;
    private final ObjectMapper mapper = new ObjectMapper();

    private String adminToken;
    private String empToken;
    private String seekerToken;

    @BeforeEach
    void setUp() {
        store.reset(passwordService);
        adminToken = jwtService.generateToken(1, "admin@portal.test", "ADMIN", null);
        empToken = jwtService.generateToken(10, "emp@portal.test", "EMPLOYER", 101L);
        seekerToken = jwtService.generateToken(20, "seeker@portal.test", "JOBSEEKER", 201L);
    }

    @Test
    void fullJobApplicationAndStatusLifecycleWorksEndToEnd() throws Exception {
        // Admin creates a category
        MvcResult catRes = mockMvc.perform(post("/api/categories/add")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryName\":\"Backend Engineering\"}"))
                .andExpect(status().isOk())
                .andReturn();
        long catId = mapper.readTree(catRes.getResponse().getContentAsString()).get("categoryID").asLong();

        // Employer creates a job
        MvcResult jobRes = mockMvc.perform(post("/api/jobs/add")
                        .header("Authorization", "Bearer " + empToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format(
                                "{\"categoryID\":%d,\"title\":\"Spring Boot Dev\",\"description\":\"Build APIs\",\"location\":\"Chennai\",\"salary\":75000,\"jobType\":\"Full Time\"}",
                                catId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.employerID").value(101))
                .andReturn();
        int jobId = mapper.readTree(jobRes.getResponse().getContentAsString()).get("jobID").asInt();

        // Public reads job, employer updates job
        mockMvc.perform(get("/api/jobs/" + jobId)).andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Spring Boot Dev"));
        mockMvc.perform(put("/api/jobs/" + jobId)
                        .header("Authorization", "Bearer " + empToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Senior Spring Boot Dev\",\"salary\":95000}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Senior Spring Boot Dev"))
                .andExpect(jsonPath("$.salary").value(95000.0));

        // Seeker creates resume & applies
        MvcResult resumeRes = mockMvc.perform(post("/api/resumes/add")
                        .header("Authorization", "Bearer " + seekerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"skills\":\"Java, Spring\",\"education\":\"B.E CSE\",\"experience\":\"2 yrs\"}"))
                .andExpect(status().isOk())
                .andReturn();
        long resumeId = mapper.readTree(resumeRes.getResponse().getContentAsString()).get("resumeID").asLong();

        MvcResult appRes = mockMvc.perform(post("/api/applications/add")
                        .header("Authorization", "Bearer " + seekerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"jobID\":%d,\"resumeID\":%d}", jobId, resumeId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("Applied"))
                .andReturn();
        long appId = mapper.readTree(appRes.getResponse().getContentAsString()).get("applicationID").asLong();

        // Duplicate blocked with 409
        mockMvc.perform(post("/api/applications/add")
                        .header("Authorization", "Bearer " + seekerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"jobID\":%d,\"resumeID\":%d}", jobId, resumeId)))
                .andExpect(status().isConflict());

        // Employer transitions statuses + rejects invalid status
        mockMvc.perform(patch("/api/applications/" + appId + "/status")
                        .header("Authorization", "Bearer " + empToken)
                        .contentType(MediaType.TEXT_PLAIN)
                        .content("InvalidStatus"))
                .andExpect(status().isBadRequest());
        for (String next : new String[] { "Under Review", "Shortlisted", "Selected" }) {
            mockMvc.perform(patch("/api/applications/" + appId + "/status")
                            .header("Authorization", "Bearer " + empToken)
                            .contentType(MediaType.TEXT_PLAIN)
                            .content(next))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.status").value(next));
        }

        // Seeker withdraws application
        mockMvc.perform(delete("/api/applications/" + appId)
                        .header("Authorization", "Bearer " + seekerToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/applications/" + appId)
                        .header("Authorization", "Bearer " + seekerToken))
                .andExpect(status().isNotFound());

        // Employer deletes job & confirms 404
        mockMvc.perform(delete("/api/jobs/" + jobId)
                        .header("Authorization", "Bearer " + empToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/jobs/" + jobId))
                .andExpect(status().isNotFound());

        // Admin updates & deletes category
        mockMvc.perform(put("/api/categories/" + catId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryName\":\"Cloud Engineering\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.categoryName").value("Cloud Engineering"));
        mockMvc.perform(delete("/api/categories/" + catId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
    }

    @Test
    void resumeCreateEditPdfUploadViewAndDeleteCleansDiskFile() throws Exception {
        // Create
        MvcResult created = mockMvc.perform(post("/api/resumes/add")
                        .header("Authorization", "Bearer " + seekerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"skills\":\"Java\",\"education\":\"B.E\",\"experience\":\"1 yr\"}"))
                .andExpect(status().isOk())
                .andReturn();
        long resumeId = mapper.readTree(created.getResponse().getContentAsString()).get("resumeID").asLong();

        // Edit
        mockMvc.perform(patch("/api/resumes/" + resumeId)
                        .header("Authorization", "Bearer " + seekerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"skills\":\"Java, React\",\"education\":\"B.E CSE\",\"experience\":\"2 yrs\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.skills").value("Java, React"));

        // Upload real PDF header
        byte[] pdfBytes = "%PDF-1.7\n%Phase5Test\n1 0 obj<<>>endobj\n%%EOF".getBytes(StandardCharsets.UTF_8);
        MockMultipartFile pdfFile = new MockMultipartFile("file", "cv.pdf", "application/pdf", pdfBytes);
        MvcResult uploaded = mockMvc.perform(multipart("/api/resumes/" + resumeId + "/upload")
                        .file(pdfFile)
                        .header("Authorization", "Bearer " + seekerToken))
                .andExpect(status().isOk())
                .andReturn();
        String storedPath = mapper.readTree(uploaded.getResponse().getContentAsString()).get("filePath").asText();
        Path diskFile = Paths.get("uploads", "resumes").toAbsolutePath()
                .resolve(Paths.get(storedPath).getFileName().toString()).normalize();
        assertTrue(Files.exists(diskFile), "Uploaded PDF should exist on disk");

        // View PDF via authenticated endpoint
        mockMvc.perform(get("/api/resumes/" + resumeId + "/view")
                        .header("Authorization", "Bearer " + seekerToken))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andExpect(content().bytes(pdfBytes));

        // Reject spoofed non-PDF upload
        MockMultipartFile fake = new MockMultipartFile("file", "bad.pdf", "application/pdf",
                "not really a pdf".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/api/resumes/" + resumeId + "/upload")
                        .file(fake)
                        .header("Authorization", "Bearer " + seekerToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));

        // Delete resume removes both record & PDF file on disk
        mockMvc.perform(delete("/api/resumes/" + resumeId)
                        .header("Authorization", "Bearer " + seekerToken))
                .andExpect(status().isOk());
        assertFalse(Files.exists(diskFile), "Deleted resume PDF must be removed from disk");
    }

    @Test
    void companyEmployerSeekerProfileVerificationAndPasswordResetFlowsWork() throws Exception {
        // Employer profile & company CRUD
        mockMvc.perform(put("/api/employers/101")
                        .header("Authorization", "Bearer " + empToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"companyName\":\"Acme Tech\",\"companyDescription\":\"IT Services\",\"location\":\"Bangalore\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.companyName").value("Acme Tech"));

        MvcResult compRes = mockMvc.perform(post("/api/companies/add")
                        .header("Authorization", "Bearer " + empToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"companyName\":\"Acme Tech\",\"description\":\"IT Services\",\"location\":\"Bangalore\",\"website\":\"https://acme.test\"}"))
                .andExpect(status().isOk())
                .andReturn();
        long compId = mapper.readTree(compRes.getResponse().getContentAsString()).get("companyID").asLong();

        mockMvc.perform(put("/api/companies/" + compId)
                        .header("Authorization", "Bearer " + empToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"companyName\":\"Acme Tech Pvt\",\"location\":\"Chennai\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.companyName").value("Acme Tech Pvt"));

        mockMvc.perform(delete("/api/companies/" + compId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        // Job seeker profile update
        mockMvc.perform(put("/api/jobseekers/201")
                        .header("Authorization", "Bearer " + seekerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Seeker Updated\",\"email\":\"Seeker.New@Portal.Test\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("Seeker Updated"))
                .andExpect(jsonPath("$.email").value("seeker.new@portal.test"));

        // Register -> email verify redirect -> login -> forgot password -> reset password -> login
        mockMvc.perform(post("/api/users/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Flow User\",\"email\":\"flow@portal.test\",\"password\":\"InitialPass!1\",\"role\":\"JOBSEEKER\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        User reg = store.users.values().stream()
                .filter(u -> "flow@portal.test".equals(u.getEmail())).findFirst().orElseThrow();
        String verifyTok = reg.getVerificationToken();
        assertNotNull(verifyTok);

        mockMvc.perform(get("/api/users/verify").param("token", verifyTok))
                .andExpect(status().isFound())
                .andExpect(redirectedUrl("http://localhost:3000/?verified=true"));

        // Forgot & reset password
        mockMvc.perform(post("/api/users/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"flow@portal.test\"}"))
                .andExpect(status().isOk());
        String resetTok = reg.getPasswordResetToken();
        assertNotNull(resetTok);

        mockMvc.perform(post("/api/users/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"token\":\"%s\",\"newPassword\":\"ResetPass!99\"}", resetTok)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        // Old password fails, new password logs in
        mockMvc.perform(post("/api/users/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"flow@portal.test\",\"password\":\"InitialPass!1\"}"))
                .andExpect(status().isUnauthorized());
        MvcResult loginRes = mockMvc.perform(post("/api/users/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"flow@portal.test\",\"password\":\"ResetPass!99\"}"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode loginJson = mapper.readTree(loginRes.getResponse().getContentAsString());
        assertNotNull(loginJson.get("token").asText());
    }

    @SpringBootConfiguration
    @EnableAutoConfiguration(exclude = {
            DataSourceAutoConfiguration.class,
            HibernateJpaAutoConfiguration.class,
            UserDetailsServiceAutoConfiguration.class
    })
    @Import({
            SecurityConfig.class,
            JwtAuthenticationFilter.class,
            JwtService.class,
            PasswordService.class,
            GlobalExceptionHandler.class,
            UserController.class,
            JobController.class,
            ApplicationController.class,
            ResumeController.class,
            EmployerController.class,
            JobSeekerController.class,
            CompanyController.class,
            CategoryController.class,
            EmployerService.class,
            JobSeekerService.class,
            JobService.class,
            ApplicationService.class,
            ResumeService.class,
            CategoryService.class
    })
    static class TestApp {
        @Bean TestStore testStore() { return new TestStore(); }
        @Bean EmailService emailService() { return mock(EmailService.class); }
        @Bean UserRepository userRepository(TestStore s) { return s.userRepo; }
        @Bean EmployerRepository employerRepository(TestStore s) { return s.employerRepo; }
        @Bean JobSeekerRepository jobSeekerRepository(TestStore s) { return s.seekerRepo; }
        @Bean JobRepository jobRepository(TestStore s) { return s.jobRepo; }
        @Bean ApplicationRepository applicationRepository(TestStore s) { return s.appRepo; }
        @Bean ResumeRepository resumeRepository(TestStore s) { return s.resumeRepo; }
        @Bean CompanyRepository companyRepository(TestStore s) { return s.companyRepo; }
        @Bean CategoryRepository categoryRepository(TestStore s) { return s.categoryRepo; }
    }

    static class TestStore {
        final Map<Integer, User> users = new LinkedHashMap<>();
        final Map<Long, Employer> employers = new LinkedHashMap<>();
        final Map<Long, JobSeeker> seekers = new LinkedHashMap<>();
        final Map<Integer, Job> jobs = new LinkedHashMap<>();
        final Map<Long, Application> applications = new LinkedHashMap<>();
        final Map<Long, Resume> resumes = new LinkedHashMap<>();
        final Map<Long, Company> companies = new LinkedHashMap<>();
        final Map<Long, Category> categories = new LinkedHashMap<>();

        final UserRepository userRepo = mock(UserRepository.class);
        final EmployerRepository employerRepo = mock(EmployerRepository.class);
        final JobSeekerRepository seekerRepo = mock(JobSeekerRepository.class);
        final JobRepository jobRepo = mock(JobRepository.class);
        final ApplicationRepository appRepo = mock(ApplicationRepository.class);
        final ResumeRepository resumeRepo = mock(ResumeRepository.class);
        final CompanyRepository companyRepo = mock(CompanyRepository.class);
        final CategoryRepository categoryRepo = mock(CategoryRepository.class);

        TestStore() {
            AtomicInteger userSeq = new AtomicInteger(100);
            when(userRepo.findAll()).thenAnswer(i -> new ArrayList<>(users.values()));
            when(userRepo.findById(anyInt())).thenAnswer(i -> Optional.ofNullable(users.get(i.<Integer>getArgument(0))));
            when(userRepo.findByEmail(anyString())).thenAnswer(i ->
                    users.values().stream().filter(u -> u.getEmail().equalsIgnoreCase(i.getArgument(0))).findFirst());
            when(userRepo.findByVerificationToken(anyString())).thenAnswer(i ->
                    users.values().stream().filter(u -> Objects.equals(u.getVerificationToken(), i.getArgument(0))).findFirst());
            when(userRepo.findByPasswordResetToken(anyString())).thenAnswer(i ->
                    users.values().stream().filter(u -> Objects.equals(u.getPasswordResetToken(), i.getArgument(0))).findFirst());
            when(userRepo.save(any(User.class))).thenAnswer(i -> {
                User u = i.getArgument(0);
                if (u.getId() == null) u.setId(userSeq.getAndIncrement());
                users.put(u.getId(), u);
                return u;
            });

            AtomicLong empSeq = new AtomicLong(200);
            when(employerRepo.findAll()).thenAnswer(i -> new ArrayList<>(employers.values()));
            when(employerRepo.findById(anyLong())).thenAnswer(i -> Optional.ofNullable(employers.get(i.<Long>getArgument(0))));
            when(employerRepo.findFirstByUserIDOrderByEmployerIDAsc(anyLong())).thenAnswer(i ->
                    employers.values().stream().filter(e -> Objects.equals(e.getUserID(), i.<Long>getArgument(0))).findFirst());
            when(employerRepo.save(any(Employer.class))).thenAnswer(i -> {
                Employer e = i.getArgument(0);
                if (e.getEmployerID() == null) e.setEmployerID(empSeq.getAndIncrement());
                employers.put(e.getEmployerID(), e);
                return e;
            });

            AtomicLong seekSeq = new AtomicLong(300);
            when(seekerRepo.findAll()).thenAnswer(i -> new ArrayList<>(seekers.values()));
            when(seekerRepo.findById(anyLong())).thenAnswer(i -> Optional.ofNullable(seekers.get(i.<Long>getArgument(0))));
            when(seekerRepo.findFirstByUserIDOrderBySeekerIDAsc(anyLong())).thenAnswer(i ->
                    seekers.values().stream().filter(s -> Objects.equals(s.getUserID(), i.<Long>getArgument(0))).findFirst());
            when(seekerRepo.save(any(JobSeeker.class))).thenAnswer(i -> {
                JobSeeker s = i.getArgument(0);
                if (s.getSeekerID() == null) s.setSeekerID(seekSeq.getAndIncrement());
                seekers.put(s.getSeekerID(), s);
                return s;
            });

            AtomicInteger jobSeq = new AtomicInteger(50);
            when(jobRepo.findAll()).thenAnswer(i -> new ArrayList<>(jobs.values()));
            when(jobRepo.findById(anyInt())).thenAnswer(i -> Optional.ofNullable(jobs.get(i.<Integer>getArgument(0))));
            when(jobRepo.save(any(Job.class))).thenAnswer(i -> {
                Job j = i.getArgument(0);
                if (j.getJobID() == null) j.setJobID(jobSeq.getAndIncrement());
                jobs.put(j.getJobID(), j);
                return j;
            });
            doAnswer(i -> { jobs.remove(i.<Integer>getArgument(0)); return null; }).when(jobRepo).deleteById(anyInt());

            AtomicLong appSeq = new AtomicLong(1000);
            when(appRepo.findAll()).thenAnswer(i -> new ArrayList<>(applications.values()));
            when(appRepo.findById(anyLong())).thenAnswer(i -> Optional.ofNullable(applications.get(i.<Long>getArgument(0))));
            when(appRepo.existsByJobIDAndSeekerID(anyLong(), anyLong())).thenAnswer(i ->
                    applications.values().stream().anyMatch(a ->
                            Objects.equals(a.getJobID(), i.<Long>getArgument(0))
                            && Objects.equals(a.getSeekerID(), i.<Long>getArgument(1))));
            when(appRepo.save(any(Application.class))).thenAnswer(i -> {
                Application a = i.getArgument(0);
                if (a.getApplicationID() == null) a.setApplicationID(appSeq.getAndIncrement());
                applications.put(a.getApplicationID(), a);
                return a;
            });
            doAnswer(i -> { applications.remove(i.<Long>getArgument(0)); return null; }).when(appRepo).deleteById(anyLong());

            AtomicLong resSeq = new AtomicLong(500);
            when(resumeRepo.findAll()).thenAnswer(i -> new ArrayList<>(resumes.values()));
            when(resumeRepo.findById(anyLong())).thenAnswer(i -> Optional.ofNullable(resumes.get(i.<Long>getArgument(0))));
            when(resumeRepo.save(any(Resume.class))).thenAnswer(i -> {
                Resume r = i.getArgument(0);
                if (r.getResumeID() == null) r.setResumeID(resSeq.getAndIncrement());
                resumes.put(r.getResumeID(), r);
                return r;
            });
            doAnswer(i -> { resumes.remove(i.<Long>getArgument(0)); return null; }).when(resumeRepo).deleteById(anyLong());

            AtomicLong compSeq = new AtomicLong(300);
            when(companyRepo.findAll()).thenAnswer(i -> new ArrayList<>(companies.values()));
            when(companyRepo.findById(anyLong())).thenAnswer(i -> Optional.ofNullable(companies.get(i.<Long>getArgument(0))));
            when(companyRepo.save(any(Company.class))).thenAnswer(i -> {
                Company c = i.getArgument(0);
                if (c.getCompanyID() == null) c.setCompanyID(compSeq.getAndIncrement());
                companies.put(c.getCompanyID(), c);
                return c;
            });
            doAnswer(i -> { companies.remove(i.<Company>getArgument(0).getCompanyID()); return null; }).when(companyRepo).delete(any(Company.class));

            AtomicLong catSeq = new AtomicLong(10);
            when(categoryRepo.findAll()).thenAnswer(i -> new ArrayList<>(categories.values()));
            when(categoryRepo.findById(anyLong())).thenAnswer(i -> Optional.ofNullable(categories.get(i.<Long>getArgument(0))));
            when(categoryRepo.save(any(Category.class))).thenAnswer(i -> {
                Category c = i.getArgument(0);
                if (c.getCategoryID() == null) c.setCategoryID(catSeq.getAndIncrement());
                categories.put(c.getCategoryID(), c);
                return c;
            });
            doAnswer(i -> { categories.remove(i.<Long>getArgument(0)); return null; }).when(categoryRepo).deleteById(anyLong());
        }

        void reset(PasswordService pw) {
            users.clear(); employers.clear(); seekers.clear(); jobs.clear();
            applications.clear(); resumes.clear(); companies.clear(); categories.clear();

            User admin = new User(); admin.setId(1); admin.setName("Admin"); admin.setEmail("admin@portal.test");
            admin.setPassword(pw.encode("AdminPass!1")); admin.setRole("ADMIN"); admin.setVerified(true);
            users.put(1, admin);

            User empUser = new User(); empUser.setId(10); empUser.setName("Emp"); empUser.setEmail("emp@portal.test");
            empUser.setPassword(pw.encode("EmpPass!1")); empUser.setRole("EMPLOYER"); empUser.setVerified(true);
            users.put(10, empUser);

            User seekUser = new User(); seekUser.setId(20); seekUser.setName("Seeker"); seekUser.setEmail("seeker@portal.test");
            seekUser.setPassword(pw.encode("SeekPass!1")); seekUser.setRole("JOBSEEKER"); seekUser.setVerified(true);
            users.put(20, seekUser);

            Employer e1 = new Employer(10L, "Initial Co", "Desc", "Chennai"); e1.setEmployerID(101L);
            employers.put(101L, e1);

            JobSeeker s1 = new JobSeeker(20L, "Seeker One", "seeker@portal.test"); s1.setSeekerID(201L);
            seekers.put(201L, s1);
        }
    }
}
