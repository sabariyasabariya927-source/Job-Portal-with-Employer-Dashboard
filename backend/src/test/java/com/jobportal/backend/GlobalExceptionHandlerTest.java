package com.jobportal.backend;

import java.util.Map;

import com.jobportal.backend.controller.GlobalExceptionHandler;

import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import static org.junit.jupiter.api.Assertions.*;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void returnsBadRequestJsonForValidationErrors() {
        ResponseEntity<Map<String, Object>> res =
                handler.handleIllegalArgument(new IllegalArgumentException("location is required"));
        assertEquals(400, res.getStatusCode().value());
        assertEquals(Boolean.FALSE, res.getBody().get("success"));
        assertEquals("location is required", res.getBody().get("message"));
    }

    @Test
    void returnsBadRequestJsonForMalformedJson() {
        ResponseEntity<Map<String, Object>> res =
                handler.handleUnreadableBody(new HttpMessageNotReadableException("bad json", null, null));
        assertEquals(400, res.getStatusCode().value());
        assertEquals(Boolean.FALSE, res.getBody().get("success"));
    }

    @Test
    void returnsPayloadTooLargeForOversizedUpload() {
        ResponseEntity<Map<String, Object>> res =
                handler.handleMaxUploadSize(new MaxUploadSizeExceededException(1024));
        assertEquals(413, res.getStatusCode().value());
        assertEquals(Boolean.FALSE, res.getBody().get("success"));
    }
}
