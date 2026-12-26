package com.jobportal.backend.security;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

@Service
public class JwtService {

    private static final Logger log = LoggerFactory.getLogger(JwtService.class);

    private static final String HMAC_ALGO = "HmacSHA256";
    private static final Base64.Encoder B64_URL_ENC = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder B64_URL_DEC = Base64.getUrlDecoder();
    private static final String HEADER_B64 = B64_URL_ENC.encodeToString(
            "{\"alg\":\"HS256\",\"typ\":\"JWT\"}".getBytes(StandardCharsets.UTF_8));

    private final byte[] secretBytes;
    private final long expirationSeconds;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public JwtService(
            @Value("${JWT_SECRET:}") String configuredSecret,
            @Value("${jwt.expiration-seconds:86400}") long expirationSeconds) {
        this.expirationSeconds = expirationSeconds > 0 ? expirationSeconds : 86400L;

        if (configuredSecret != null && configuredSecret.trim().length() >= 32) {
            this.secretBytes = configuredSecret.trim().getBytes(StandardCharsets.UTF_8);
        } else {
            byte[] randomKey = new byte[32];
            new SecureRandom().nextBytes(randomKey);
            this.secretBytes = randomKey;
            log.warn("JWT_SECRET is not set or shorter than 32 characters. "
                    + "Using an ephemeral random key for this runtime; set JWT_SECRET "
                    + "so tokens persist across restarts.");
        }
    }

    public String generateToken(Integer userId, String email, String role, Long profileId) {
        long now = Instant.now().getEpochSecond();
        Map<String, Object> claims = new LinkedHashMap<>();
        claims.put("sub", email);
        claims.put("uid", userId);
        claims.put("role", role != null ? role.trim().toUpperCase() : "");
        if (profileId != null) {
            claims.put("pid", profileId);
        }
        claims.put("iat", now);
        claims.put("exp", now + expirationSeconds);

        try {
            byte[] payloadBytes = objectMapper.writeValueAsBytes(claims);
            String payloadB64 = B64_URL_ENC.encodeToString(payloadBytes);
            String unsigned = HEADER_B64 + "." + payloadB64;
            String signatureB64 = B64_URL_ENC.encodeToString(sign(unsigned));
            return unsigned + "." + signatureB64;
        } catch (Exception e) {
            throw new IllegalStateException("Failed to generate JWT token", e);
        }
    }

    public AuthPrincipal parseAndValidate(String token) {
        if (token == null || token.isBlank()) {
            return null;
        }

        String[] parts = token.split("\\.");
        if (parts.length != 3) {
            return null;
        }

        String unsigned = parts[0] + "." + parts[1];
        byte[] expectedSig;
        byte[] actualSig;
        try {
            expectedSig = sign(unsigned);
            actualSig = B64_URL_DEC.decode(parts[2]);
        } catch (Exception e) {
            return null;
        }

        if (!MessageDigest.isEqual(expectedSig, actualSig)) {
            return null;
        }

        try {
            Map<String, Object> header = objectMapper.readValue(
                    B64_URL_DEC.decode(parts[0]),
                    new TypeReference<Map<String, Object>>() {});
            if (!"HS256".equals(header.get("alg"))) {
                return null;
            }

            Map<String, Object> claims = objectMapper.readValue(
                    B64_URL_DEC.decode(parts[1]),
                    new TypeReference<Map<String, Object>>() {});

            Object expObj = claims.get("exp");
            if (!(expObj instanceof Number expNum)) {
                return null;
            }
            if (Instant.now().getEpochSecond() >= expNum.longValue()) {
                return null;
            }

            String email = claims.get("sub") instanceof String s ? s : null;
            Integer userId = claims.get("uid") instanceof Number n ? n.intValue() : null;
            String role = claims.get("role") instanceof String r ? r.trim().toUpperCase() : null;
            Long profileId = claims.get("pid") instanceof Number p ? p.longValue() : null;

            if (email == null || userId == null || role == null || role.isEmpty()) {
                return null;
            }

            return new AuthPrincipal(userId, email, role, profileId);
        } catch (Exception e) {
            return null;
        }
    }

    private byte[] sign(String data) throws Exception {
        Mac mac = Mac.getInstance(HMAC_ALGO);
        mac.init(new SecretKeySpec(secretBytes, HMAC_ALGO));
        return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
    }
}
