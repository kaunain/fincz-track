package com.fincz.track;

import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

@SpringBootTest
@ActiveProfiles("test")
class ApiIntegrationTest {

    @Autowired
    private WebApplicationContext context;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        this.mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();
    }

    @Test
    void demoWorkflowPortfolioAnalyticsMarketAiAndSecurityGuards() throws Exception {
        MvcResult demoResult = mockMvc.perform(post("/auth/demo")
                        .header("X-Forwarded-For", "198.51.100.20"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Frame-Options", "DENY"))
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andReturn();

        JsonNode demoJson = objectMapper.readTree(demoResult.getResponse().getContentAsString());
        String demoToken = demoJson.get("token").asText();

        mockMvc.perform(get("/users/me")
                        .header("Authorization", "Bearer " + demoToken)
                        .header("X-Forwarded-For", "198.51.100.21"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("demo@fincz.com"))
                .andExpect(jsonPath("$.role").value("ROLE_DEMO"));

        mockMvc.perform(get("/users/me/audit-logs")
                        .header("Authorization", "Bearer " + demoToken)
                        .header("X-Forwarded-For", "198.51.100.21"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].eventType").isNotEmpty());

        mockMvc.perform(put("/auth/change-password")
                        .header("Authorization", "Bearer " + demoToken)
                        .header("X-Forwarded-For", "198.51.100.21")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"Demo@1234\",\"newPassword\":\"NewPass@1234\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/admin/stats")
                        .header("Authorization", "Bearer " + demoToken)
                        .header("X-Forwarded-For", "198.51.100.21"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/portfolio")
                        .header("Authorization", "Bearer " + demoToken)
                        .header("X-Forwarded-For", "198.51.100.21"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray());

        mockMvc.perform(post("/portfolio/add")
                        .header("Authorization", "Bearer " + demoToken)
                        .header("X-Forwarded-For", "198.51.100.21")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"STOCKS\",\"name\":\"TCS\",\"symbol\":\"TCS.NS\","
                                + "\"units\":2,\"buyPrice\":3500,\"purchaseDate\":\"2026-01-15\","
                                + "\"broker\":\"Zerodha\",\"notes\":\"Core IT\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.symbol").value("TCS.NS"))
                .andExpect(jsonPath("$.broker").value("Zerodha"));

        mockMvc.perform(get("/market/search?q=hdfc")
                        .header("Authorization", "Bearer " + demoToken)
                        .header("X-Forwarded-For", "198.51.100.21"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].symbol").isNotEmpty());

        mockMvc.perform(get("/portfolio/networth")
                        .header("Authorization", "Bearer " + demoToken)
                        .header("X-Forwarded-For", "198.51.100.21"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/portfolio/analytics/summary")
                        .header("Authorization", "Bearer " + demoToken)
                        .header("X-Forwarded-For", "198.51.100.21"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/portfolio/analytics/projection?years=5&monthly=5000")
                        .header("Authorization", "Bearer " + demoToken)
                        .header("X-Forwarded-For", "198.51.100.21"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/portfolio/export-market-registry")
                        .header("Authorization", "Bearer " + demoToken)
                        .header("X-Forwarded-For", "198.51.100.21"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/market/price/TCS.NS")
                        .header("Authorization", "Bearer " + demoToken)
                        .header("X-Forwarded-For", "198.51.100.21"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/ai/copilot")
                        .header("Authorization", "Bearer " + demoToken)
                        .header("X-Forwarded-For", "198.51.100.22")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"question\":\"Summarize my holdings\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.summary").isNotEmpty());

        mockMvc.perform(post("/auth/logout")
                        .header("Authorization", "Bearer " + demoToken)
                        .header("X-Forwarded-For", "198.51.100.23"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/users/me")
                        .header("Authorization", "Bearer " + demoToken)
                        .header("X-Forwarded-For", "198.51.100.23"))
                .andExpect(status().isForbidden());
    }

    @Test
    void signupAndLoginFlowWorksForStandardUser() throws Exception {
        mockMvc.perform(post("/auth/signup")
                        .header("X-Forwarded-For", "198.51.100.30")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Test User\",\"email\":\"user1@fincz.com\",\"password\":\"Strong@1234\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/auth/login")
                        .header("X-Forwarded-For", "198.51.100.31")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"user1@fincz.com\",\"password\":\"Strong@1234\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty());
    }
}
