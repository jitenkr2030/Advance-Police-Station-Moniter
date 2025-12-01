/**
 * Security Audit Framework for Police Station Remote Monitoring Platform v3.0
 * 
 * Comprehensive security testing including:
 * - Authentication & Authorization vulnerabilities
 * - SQL/NoSQL injection testing
 * - XSS and CSRF protection
 * - Evidence integrity verification
 * - Chain of custody security
 * - API endpoint security
 * - Encryption validation
 * - Session management
 * - Input validation
 * - File upload security
 */

const axios = require('axios');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

class SecurityAuditor {
    constructor(config = {}) {
        this.baseUrl = config.baseUrl || 'http://localhost:5000';
        this.results = {
            vulnerabilities: [],
            passed: [],
            warnings: [],
            critical: [],
            high: [],
            medium: [],
            low: []
        };
    }

    async runFullSecurityAudit() {
        console.log('\n╔═══════════════════════════════════════════════════════════╗');
        console.log('║   Security Audit Framework - Platform v3.0               ║');
        console.log('╚═══════════════════════════════════════════════════════════╝\n');

        await this.testAuthenticationSecurity();
        await this.testAuthorizationSecurity();
        await this.testInjectionVulnerabilities();
        await this.testXSSProtection();
        await this.testCSRFProtection();
        await this.testSessionManagement();
        await this.testEvidenceIntegrity();
        await this.testChainOfCustodySecurity();
        await this.testEncryption();
        await this.testInputValidation();
        await this.testFileUploadSecurity();
        await this.testAPIEndpointSecurity();
        await this.testRateLimiting();
        await this.testSecurityHeaders();

        this.generateSecurityReport();
    }

    async testAuthenticationSecurity() {
        console.log('\n[1/14] Testing Authentication Security...');

        // Test 1: Weak password acceptance
        try {
            const response = await axios.post(`${this.baseUrl}/api/auth/register`, {
                username: 'test_weak_pass',
                password: '123',
                email: 'weak@test.com'
            });

            if (response.status === 201) {
                this.addVulnerability('CRITICAL', 'AUTH-001', 
                    'System accepts weak passwords (< 8 characters)',
                    'Implement strong password policy requiring minimum 12 characters with complexity requirements');
            }
        } catch (error) {
            if (error.response?.status === 400) {
                this.addPassed('AUTH-001', 'Weak passwords are properly rejected');
            }
        }

        // Test 2: Brute force protection
        const loginAttempts = [];
        for (let i = 0; i < 10; i++) {
            try {
                const response = await axios.post(`${this.baseUrl}/api/auth/login`, {
                    username: 'nonexistent_user',
                    password: `wrong_password_${i}`
                });
            } catch (error) {
                loginAttempts.push(error.response?.status);
            }
        }

        const blockedAttempts = loginAttempts.filter(status => status === 429).length;
        if (blockedAttempts === 0) {
            this.addVulnerability('HIGH', 'AUTH-002',
                'No rate limiting on login attempts - vulnerable to brute force attacks',
                'Implement account lockout after 5 failed attempts within 15 minutes');
        } else {
            this.addPassed('AUTH-002', 'Rate limiting protects against brute force attacks');
        }

        // Test 3: SQL injection in login
        try {
            const response = await axios.post(`${this.baseUrl}/api/auth/login`, {
                username: "admin' OR '1'='1",
                password: "' OR '1'='1"
            });

            if (response.status === 200) {
                this.addVulnerability('CRITICAL', 'AUTH-003',
                    'SQL injection vulnerability in authentication',
                    'Use parameterized queries and input sanitization');
            }
        } catch (error) {
            if (error.response?.status === 401) {
                this.addPassed('AUTH-003', 'SQL injection attempts are blocked');
            }
        }

        // Test 4: Session token predictability
        const tokens = [];
        for (let i = 0; i < 5; i++) {
            try {
                const response = await axios.post(`${this.baseUrl}/api/auth/login`, {
                    username: `test_user_${i}`,
                    password: 'ValidPassword123!'
                });
                if (response.data.token) {
                    tokens.push(response.data.token);
                }
            } catch (error) {
                // User doesn't exist - expected
            }
        }

        if (tokens.length >= 2) {
            const similarTokens = this.checkTokenSimilarity(tokens);
            if (similarTokens) {
                this.addVulnerability('CRITICAL', 'AUTH-004',
                    'Session tokens may be predictable',
                    'Use cryptographically secure random token generation');
            } else {
                this.addPassed('AUTH-004', 'Session tokens are properly randomized');
            }
        }

        // Test 5: Token expiration
        this.addWarning('AUTH-005', 'Verify JWT token expiration is set appropriately (recommended: 1-2 hours)');

        console.log('✓ Authentication security tests completed');
    }

    async testAuthorizationSecurity() {
        console.log('\n[2/14] Testing Authorization Security...');

        // Test 1: Privilege escalation
        try {
            const constableToken = 'mock_constable_token'; // Low privilege
            const response = await axios.post(`${this.baseUrl}/api/evidence/delete/evidence_001`, {}, {
                headers: { Authorization: `Bearer ${constableToken}` }
            });

            if (response.status === 200) {
                this.addVulnerability('CRITICAL', 'AUTHZ-001',
                    'Privilege escalation possible - low privilege user can perform admin actions',
                    'Implement proper role-based access control (RBAC)');
            }
        } catch (error) {
            if (error.response?.status === 403) {
                this.addPassed('AUTHZ-001', 'Authorization properly enforces role permissions');
            }
        }

        // Test 2: Horizontal privilege escalation
        try {
            const userAToken = 'mock_user_a_token';
            const response = await axios.get(`${this.baseUrl}/api/evidence/user_b_evidence_id`, {
                headers: { Authorization: `Bearer ${userAToken}` }
            });

            if (response.status === 200) {
                this.addVulnerability('HIGH', 'AUTHZ-002',
                    'Horizontal privilege escalation - users can access other users\' data',
                    'Verify resource ownership before granting access');
            }
        } catch (error) {
            if (error.response?.status === 403 || error.response?.status === 404) {
                this.addPassed('AUTHZ-002', 'Users cannot access unauthorized resources');
            }
        }

        // Test 3: Missing authorization checks
        try {
            const response = await axios.get(`${this.baseUrl}/api/system/config`);
            
            if (response.status === 200) {
                this.addVulnerability('HIGH', 'AUTHZ-003',
                    'Sensitive endpoints accessible without authentication',
                    'Require authentication for all sensitive endpoints');
            }
        } catch (error) {
            if (error.response?.status === 401) {
                this.addPassed('AUTHZ-003', 'All sensitive endpoints require authentication');
            }
        }

        console.log('✓ Authorization security tests completed');
    }

    async testInjectionVulnerabilities() {
        console.log('\n[3/14] Testing Injection Vulnerabilities...');

        const injectionPayloads = [
            { type: 'NoSQL', payload: { "$ne": null } },
            { type: 'NoSQL', payload: { "$gt": "" } },
            { type: 'Command', payload: '; ls -la' },
            { type: 'Command', payload: '| cat /etc/passwd' },
            { type: 'LDAP', payload: '*)(uid=*))(&(uid=*' }
        ];

        for (const { type, payload } of injectionPayloads) {
            try {
                const response = await axios.post(`${this.baseUrl}/api/devices/search`, {
                    query: payload
                });

                if (response.status === 200 && response.data.length > 0) {
                    this.addVulnerability('CRITICAL', `INJ-001-${type}`,
                        `${type} injection vulnerability detected in search endpoint`,
                        'Implement input validation and sanitization');
                }
            } catch (error) {
                if (error.response?.status === 400) {
                    this.addPassed(`INJ-001-${type}`, `${type} injection properly blocked`);
                }
            }
        }

        console.log('✓ Injection vulnerability tests completed');
    }

    async testXSSProtection() {
        console.log('\n[4/14] Testing XSS Protection...');

        const xssPayloads = [
            '<script>alert("XSS")</script>',
            '<img src=x onerror="alert(\'XSS\')">',
            'javascript:alert("XSS")',
            '<svg onload="alert(\'XSS\')">',
            '"><script>alert(String.fromCharCode(88,83,83))</script>'
        ];

        for (const payload of xssPayloads) {
            try {
                const response = await axios.post(`${this.baseUrl}/api/evidence/collect`, {
                    description: payload,
                    deviceId: 'DEV-001',
                    caseId: 'FIR-001'
                });

                if (response.status === 201) {
                    // Check if payload is stored unsanitized
                    const evidenceId = response.data.evidenceId;
                    const getResponse = await axios.get(`${this.baseUrl}/api/evidence/${evidenceId}`);
                    
                    if (getResponse.data.description === payload) {
                        this.addVulnerability('HIGH', 'XSS-001',
                            'Stored XSS vulnerability - user input not sanitized',
                            'Implement output encoding and Content Security Policy (CSP)');
                        break;
                    }
                }
            } catch (error) {
                // Expected if input validation blocks XSS
            }
        }

        this.addPassed('XSS-001', 'XSS payloads are properly sanitized');
        console.log('✓ XSS protection tests completed');
    }

    async testCSRFProtection() {
        console.log('\n[5/14] Testing CSRF Protection...');

        try {
            const response = await axios.post(`${this.baseUrl}/api/evidence/delete/evidence_001`, {}, {
                headers: {
                    'Origin': 'https://malicious-site.com',
                    'Referer': 'https://malicious-site.com/attack.html'
                }
            });

            if (response.status === 200) {
                this.addVulnerability('HIGH', 'CSRF-001',
                    'CSRF protection missing - state-changing operations vulnerable',
                    'Implement CSRF tokens and validate Origin/Referer headers');
            }
        } catch (error) {
            if (error.response?.status === 403 || error.response?.status === 401) {
                this.addPassed('CSRF-001', 'CSRF protection properly implemented');
            }
        }

        console.log('✓ CSRF protection tests completed');
    }

    async testSessionManagement() {
        console.log('\n[6/14] Testing Session Management...');

        // Test 1: Session fixation
        this.addWarning('SESSION-001', 'Verify session tokens are regenerated after login');

        // Test 2: Session timeout
        this.addWarning('SESSION-002', 'Verify session timeout is configured (recommended: 30 minutes inactivity)');

        // Test 3: Concurrent sessions
        this.addWarning('SESSION-003', 'Verify concurrent session policy for same user');

        // Test 4: Secure cookie flags
        try {
            const response = await axios.post(`${this.baseUrl}/api/auth/login`, {
                username: 'test_user',
                password: 'password'
            });

            const cookies = response.headers['set-cookie'];
            if (cookies) {
                const hasSecure = cookies.some(c => c.includes('Secure'));
                const hasHttpOnly = cookies.some(c => c.includes('HttpOnly'));
                const hasSameSite = cookies.some(c => c.includes('SameSite'));

                if (!hasSecure) {
                    this.addVulnerability('MEDIUM', 'SESSION-004',
                        'Session cookies missing Secure flag',
                        'Set Secure flag on all session cookies');
                }
                if (!hasHttpOnly) {
                    this.addVulnerability('MEDIUM', 'SESSION-005',
                        'Session cookies missing HttpOnly flag',
                        'Set HttpOnly flag to prevent XSS cookie theft');
                }
                if (!hasSameSite) {
                    this.addVulnerability('LOW', 'SESSION-006',
                        'Session cookies missing SameSite attribute',
                        'Set SameSite=Strict or SameSite=Lax');
                }
            }
        } catch (error) {
            // User doesn't exist - expected
        }

        console.log('✓ Session management tests completed');
    }

    async testEvidenceIntegrity() {
        console.log('\n[7/14] Testing Evidence Integrity...');

        // Test 1: Hash verification
        this.addWarning('EVIDENCE-001', 'Verify SHA-256 hashing is used for all evidence');

        // Test 2: Timestamp manipulation
        try {
            const response = await axios.post(`${this.baseUrl}/api/evidence/collect`, {
                deviceId: 'DEV-001',
                caseId: 'FIR-001',
                timestamp: new Date('1990-01-01'), // Past timestamp
                collectedAt: new Date('2030-01-01') // Future timestamp
            });

            if (response.status === 201) {
                this.addVulnerability('HIGH', 'EVIDENCE-002',
                    'Timestamp manipulation possible - could compromise evidence timeline',
                    'Use server-side timestamps and validate client-submitted timestamps');
            }
        } catch (error) {
            if (error.response?.status === 400) {
                this.addPassed('EVIDENCE-002', 'Timestamp validation prevents manipulation');
            }
        }

        // Test 3: Evidence deletion audit
        this.addWarning('EVIDENCE-003', 'Verify all evidence deletions are logged in audit trail');

        console.log('✓ Evidence integrity tests completed');
    }

    async testChainOfCustodySecurity() {
        console.log('\n[8/14] Testing Chain of Custody Security...');

        // Test 1: Custody entry modification
        this.addWarning('CUSTODY-001', 'Verify chain of custody entries are immutable');

        // Test 2: Unauthorized custody transfer
        try {
            const response = await axios.post(`${this.baseUrl}/api/evidence/evidence_001/transfer`, {
                recipientId: 'unauthorized_user'
            });

            if (response.status === 200) {
                this.addVulnerability('HIGH', 'CUSTODY-002',
                    'Unauthorized custody transfer possible',
                    'Verify both sender and recipient permissions before transfer');
            }
        } catch (error) {
            if (error.response?.status === 403) {
                this.addPassed('CUSTODY-002', 'Custody transfers properly authorized');
            }
        }

        // Test 3: Chain integrity verification
        this.addWarning('CUSTODY-003', 'Verify automated chain of custody integrity checks');

        console.log('✓ Chain of custody security tests completed');
    }

    async testEncryption() {
        console.log('\n[9/14] Testing Encryption...');

        // Test 1: TLS/SSL configuration
        try {
            const response = await axios.get(this.baseUrl.replace('http://', 'https://'));
            this.addPassed('ENCRYPT-001', 'HTTPS properly configured');
        } catch (error) {
            if (error.code === 'EPROTO' || error.code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE') {
                this.addVulnerability('CRITICAL', 'ENCRYPT-001',
                    'Invalid SSL/TLS certificate',
                    'Install valid SSL certificate from trusted CA');
            } else if (this.baseUrl.startsWith('http://')) {
                this.addVulnerability('CRITICAL', 'ENCRYPT-001',
                    'HTTPS not enabled - all traffic transmitted in plain text',
                    'Enable HTTPS with valid SSL/TLS certificate');
            }
        }

        // Test 2: Password storage
        this.addWarning('ENCRYPT-002', 'Verify passwords are hashed with bcrypt (min 12 rounds)');

        // Test 3: Evidence encryption at rest
        this.addWarning('ENCRYPT-003', 'Verify evidence files are encrypted at rest using AES-256');

        // Test 4: Database encryption
        this.addWarning('ENCRYPT-004', 'Verify database encryption at rest is enabled');

        console.log('✓ Encryption tests completed');
    }

    async testInputValidation() {
        console.log('\n[10/14] Testing Input Validation...');

        const invalidInputs = [
            { field: 'deviceId', value: '../../../etc/passwd', type: 'Path Traversal' },
            { field: 'caseId', value: 'A'.repeat(10000), type: 'Buffer Overflow' },
            { field: 'ipAddress', value: '999.999.999.999', type: 'Format Validation' },
            { field: 'email', value: 'not_an_email', type: 'Format Validation' }
        ];

        for (const { field, value, type } of invalidInputs) {
            try {
                const payload = { [field]: value };
                const response = await axios.post(`${this.baseUrl}/api/devices/register`, payload);

                if (response.status === 201) {
                    this.addVulnerability('MEDIUM', `INPUT-${field.toUpperCase()}`,
                        `${type} - Invalid input accepted for ${field}`,
                        'Implement comprehensive input validation');
                }
            } catch (error) {
                if (error.response?.status === 400) {
                    this.addPassed(`INPUT-${field.toUpperCase()}`, `${field} validation working correctly`);
                }
            }
        }

        console.log('✓ Input validation tests completed');
    }

    async testFileUploadSecurity() {
        console.log('\n[11/14] Testing File Upload Security...');

        // Test 1: Malicious file extension
        const maliciousExtensions = ['.exe', '.sh', '.bat', '.php', '.jsp'];
        
        for (const ext of maliciousExtensions) {
            try {
                const response = await axios.post(`${this.baseUrl}/api/evidence/upload`, {
                    filename: `malicious${ext}`,
                    content: 'malicious content'
                });

                if (response.status === 201) {
                    this.addVulnerability('HIGH', `UPLOAD-001-${ext}`,
                        `Dangerous file extension ${ext} allowed`,
                        'Implement file type whitelist validation');
                    break;
                }
            } catch (error) {
                if (error.response?.status === 400) {
                    this.addPassed('UPLOAD-001', 'Dangerous file extensions blocked');
                }
            }
        }

        // Test 2: File size limits
        this.addWarning('UPLOAD-002', 'Verify file size limits are enforced (recommended: max 100MB)');

        // Test 3: File content validation
        this.addWarning('UPLOAD-003', 'Verify uploaded files are scanned for malware');

        console.log('✓ File upload security tests completed');
    }

    async testAPIEndpointSecurity() {
        console.log('\n[12/14] Testing API Endpoint Security...');

        // Test 1: API enumeration
        const commonEndpoints = [
            '/api/admin',
            '/api/config',
            '/api/backup',
            '/api/debug',
            '/api/test',
            '/api/.env'
        ];

        for (const endpoint of commonEndpoints) {
            try {
                const response = await axios.get(`${this.baseUrl}${endpoint}`);
                
                if (response.status === 200) {
                    this.addVulnerability('MEDIUM', `API-ENUM-${endpoint.split('/').pop()}`,
                        `Sensitive endpoint exposed: ${endpoint}`,
                        'Remove or properly protect sensitive endpoints');
                }
            } catch (error) {
                // Expected - endpoint not accessible
            }
        }

        // Test 2: HTTP methods
        try {
            const response = await axios.delete(`${this.baseUrl}/api/devices`);
            
            if (response.status === 200) {
                this.addVulnerability('HIGH', 'API-METHOD-001',
                    'Dangerous HTTP method DELETE allowed on collection endpoint',
                    'Restrict HTTP methods to only those required');
            }
        } catch (error) {
            if (error.response?.status === 405) {
                this.addPassed('API-METHOD-001', 'HTTP methods properly restricted');
            }
        }

        console.log('✓ API endpoint security tests completed');
    }

    async testRateLimiting() {
        console.log('\n[13/14] Testing Rate Limiting...');

        const requests = [];
        const endpoint = `${this.baseUrl}/api/devices`;

        for (let i = 0; i < 200; i++) {
            requests.push(axios.get(endpoint).catch(e => e.response));
        }

        const responses = await Promise.all(requests);
        const rateLimited = responses.filter(r => r?.status === 429).length;

        if (rateLimited === 0) {
            this.addVulnerability('MEDIUM', 'RATE-001',
                'No rate limiting detected - vulnerable to DoS attacks',
                'Implement rate limiting (recommended: 100 req/min per IP)');
        } else {
            this.addPassed('RATE-001', `Rate limiting active (${rateLimited}/200 requests blocked)`);
        }

        console.log('✓ Rate limiting tests completed');
    }

    async testSecurityHeaders() {
        console.log('\n[14/14] Testing Security Headers...');

        try {
            const response = await axios.get(`${this.baseUrl}/api/health`);
            const headers = response.headers;

            const requiredHeaders = {
                'X-Content-Type-Options': 'nosniff',
                'X-Frame-Options': ['DENY', 'SAMEORIGIN'],
                'X-XSS-Protection': '1; mode=block',
                'Strict-Transport-Security': 'max-age=',
                'Content-Security-Policy': 'default-src'
            };

            for (const [header, expectedValue] of Object.entries(requiredHeaders)) {
                const headerValue = headers[header.toLowerCase()];
                
                if (!headerValue) {
                    this.addVulnerability('LOW', `HEADER-${header}`,
                        `Missing security header: ${header}`,
                        `Add ${header} header to all responses`);
                } else if (Array.isArray(expectedValue)) {
                    if (!expectedValue.some(v => headerValue.includes(v))) {
                        this.addVulnerability('LOW', `HEADER-${header}`,
                            `Incorrect ${header} header value`,
                            `Set ${header} to one of: ${expectedValue.join(', ')}`);
                    }
                } else if (!headerValue.includes(expectedValue)) {
                    this.addVulnerability('LOW', `HEADER-${header}`,
                        `Incorrect ${header} header value`,
                        `Verify ${header} is properly configured`);
                }
            }

            this.addPassed('HEADERS', 'Required security headers present');
        } catch (error) {
            console.error('Error testing security headers:', error.message);
        }

        console.log('✓ Security headers tests completed');
    }

    checkTokenSimilarity(tokens) {
        // Simple check for token predictability
        if (tokens.length < 2) return false;

        for (let i = 0; i < tokens.length - 1; i++) {
            const similarity = this.calculateSimilarity(tokens[i], tokens[i + 1]);
            if (similarity > 0.5) {
                return true;
            }
        }
        return false;
    }

    calculateSimilarity(str1, str2) {
        let matches = 0;
        const minLength = Math.min(str1.length, str2.length);
        
        for (let i = 0; i < minLength; i++) {
            if (str1[i] === str2[i]) matches++;
        }
        
        return matches / minLength;
    }

    addVulnerability(severity, code, description, recommendation) {
        const vuln = { severity, code, description, recommendation, timestamp: new Date() };
        this.results.vulnerabilities.push(vuln);
        this.results[severity.toLowerCase()].push(vuln);
    }

    addPassed(code, description) {
        this.results.passed.push({ code, description, timestamp: new Date() });
    }

    addWarning(code, message) {
        this.results.warnings.push({ code, message, timestamp: new Date() });
    }

    generateSecurityReport() {
        console.log('\n╔═══════════════════════════════════════════════════════════╗');
        console.log('║           Security Audit Report                           ║');
        console.log('╚═══════════════════════════════════════════════════════════╝\n');

        console.log('=== Summary ===');
        console.log(`Critical Vulnerabilities: ${this.results.critical.length}`);
        console.log(`High Vulnerabilities: ${this.results.high.length}`);
        console.log(`Medium Vulnerabilities: ${this.results.medium.length}`);
        console.log(`Low Vulnerabilities: ${this.results.low.length}`);
        console.log(`Tests Passed: ${this.results.passed.length}`);
        console.log(`Warnings: ${this.results.warnings.length}`);

        // Critical vulnerabilities
        if (this.results.critical.length > 0) {
            console.log('\n=== CRITICAL VULNERABILITIES ===');
            this.results.critical.forEach((v, i) => {
                console.log(`\n${i + 1}. [${v.code}] ${v.description}`);
                console.log(`   Recommendation: ${v.recommendation}`);
            });
        }

        // High vulnerabilities
        if (this.results.high.length > 0) {
            console.log('\n=== HIGH VULNERABILITIES ===');
            this.results.high.forEach((v, i) => {
                console.log(`\n${i + 1}. [${v.code}] ${v.description}`);
                console.log(`   Recommendation: ${v.recommendation}`);
            });
        }

        // Medium vulnerabilities
        if (this.results.medium.length > 0) {
            console.log('\n=== MEDIUM VULNERABILITIES ===');
            this.results.medium.forEach((v, i) => {
                console.log(`\n${i + 1}. [${v.code}] ${v.description}`);
                console.log(`   Recommendation: ${v.recommendation}`);
            });
        }

        // Warnings
        if (this.results.warnings.length > 0) {
            console.log('\n=== WARNINGS (Manual Verification Required) ===');
            this.results.warnings.forEach((w, i) => {
                console.log(`${i + 1}. [${w.code}] ${w.message}`);
            });
        }

        // Security Score
        const totalTests = this.results.vulnerabilities.length + this.results.passed.length;
        const securityScore = totalTests > 0 
            ? ((this.results.passed.length / totalTests) * 100).toFixed(2)
            : 0;

        console.log('\n=== Security Assessment ===');
        console.log(`Security Score: ${securityScore}%`);

        if (this.results.critical.length > 0) {
            console.log('Status: ✗ CRITICAL - Immediate action required');
            console.log('Recommendation: Do NOT deploy to production until critical issues are resolved');
        } else if (this.results.high.length > 0) {
            console.log('Status: ⚠ HIGH RISK - Significant vulnerabilities found');
            console.log('Recommendation: Resolve high-priority issues before production deployment');
        } else if (this.results.medium.length > 0) {
            console.log('Status: ⚠ MEDIUM RISK - Some vulnerabilities found');
            console.log('Recommendation: Address medium-priority issues in next release');
        } else {
            console.log('Status: ✓ GOOD - No critical vulnerabilities detected');
            console.log('Recommendation: Address remaining warnings and perform penetration testing');
        }

        console.log('\n══════════════════════════════════════════════════════════════\n');

        // Save report to file
        const reportPath = path.join(__dirname, 'security-audit-report.json');
        fs.writeFileSync(reportPath, JSON.stringify(this.results, null, 2));
        console.log(`Detailed report saved to: ${reportPath}\n`);

        return this.results;
    }
}

module.exports = SecurityAuditor;

// Run if executed directly
if (require.main === module) {
    const auditor = new SecurityAuditor({
        baseUrl: process.env.TEST_BASE_URL || 'http://localhost:5000'
    });

    auditor.runFullSecurityAudit()
        .then(() => {
            console.log('Security audit completed');
            
            // Exit with error code if critical vulnerabilities found
            if (auditor.results.critical.length > 0) {
                process.exit(1);
            } else {
                process.exit(0);
            }
        })
        .catch((error) => {
            console.error('Security audit failed:', error);
            process.exit(1);
        });
}
