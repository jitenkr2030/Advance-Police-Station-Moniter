#!/bin/bash
###############################################################################
# Server Hardening Script for Police Station Remote Monitoring Platform v3.0
# 
# This script implements security best practices including:
# - System updates
# - Firewall configuration
# - SSH hardening
# - User access control
# - File permissions
# - Security tools installation
# - Audit logging
# - Kernel hardening
#
# Usage: sudo ./server-hardening.sh
###############################################################################

set -euo pipefail

# Check if running as root
if [ "$EUID" -ne 0 ]; then
    echo "Please run as root (use sudo)"
    exit 1
fi

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

LOG_FILE="/var/log/server-hardening-$(date +%Y%m%d_%H%M%S).log"

log() {
    echo -e "${GREEN}[+]${NC} $1" | tee -a "$LOG_FILE"
}

log_error() {
    echo -e "${RED}[!]${NC} $1" | tee -a "$LOG_FILE"
}

log_warning() {
    echo -e "${YELLOW}[*]${NC} $1" | tee -a "$LOG_FILE"
}

###############################################################################
# 1. System Updates
###############################################################################
harden_system_updates() {
    log "Updating system packages..."
    
    apt update
    apt upgrade -y
    apt dist-upgrade -y
    apt autoremove -y
    apt autoclean
    
    log "Installing security updates automatically..."
    apt install -y unattended-upgrades apt-listchanges
    
    # Configure unattended upgrades
    cat > /etc/apt/apt.conf.d/50unattended-upgrades << 'EOF'
Unattended-Upgrade::Allowed-Origins {
    "${distro_id}:${distro_codename}-security";
    "${distro_id}ESMApps:${distro_codename}-apps-security";
};
Unattended-Upgrade::AutoFixInterruptedDpkg "true";
Unattended-Upgrade::MinimalSteps "true";
Unattended-Upgrade::Remove-Unused-Kernel-Packages "true";
Unattended-Upgrade::Remove-Unused-Dependencies "true";
Unattended-Upgrade::Automatic-Reboot "false";
Unattended-Upgrade::Automatic-Reboot-Time "03:00";
EOF
    
    dpkg-reconfigure -plow unattended-upgrades
    
    log "System updates configured"
}

###############################################################################
# 2. Firewall Configuration (UFW)
###############################################################################
harden_firewall() {
    log "Configuring firewall (UFW)..."
    
    # Install UFW
    apt install -y ufw
    
    # Default policies
    ufw --force reset
    ufw default deny incoming
    ufw default allow outgoing
    
    # Allow SSH (change port if needed)
    ufw allow 22/tcp comment 'SSH'
    
    # Allow HTTP/HTTPS
    ufw allow 80/tcp comment 'HTTP'
    ufw allow 443/tcp comment 'HTTPS'
    
    # Allow application port (only from specific IPs if possible)
    ufw allow 5000/tcp comment 'Application'
    
    # Rate limiting for SSH
    ufw limit 22/tcp
    
    # Enable firewall
    ufw --force enable
    
    # Status
    ufw status verbose
    
    log "Firewall configured and enabled"
}

###############################################################################
# 3. SSH Hardening
###############################################################################
harden_ssh() {
    log "Hardening SSH configuration..."
    
    # Backup original config
    cp /etc/ssh/sshd_config /etc/ssh/sshd_config.backup
    
    # Apply secure SSH settings
    cat > /etc/ssh/sshd_config.d/hardening.conf << 'EOF'
# SSH Hardening Configuration
Protocol 2
PermitRootLogin no
PasswordAuthentication no
PubkeyAuthentication yes
PermitEmptyPasswords no
ChallengeResponseAuthentication no
UsePAM yes
X11Forwarding no
PrintMotd no
AcceptEnv LANG LC_*
Subsystem sftp /usr/lib/openssh/sftp-server
AllowUsers policeapp
MaxAuthTries 3
MaxSessions 2
LoginGraceTime 30
ClientAliveInterval 300
ClientAliveCountMax 2
# Disable weak ciphers
Ciphers chacha20-poly1305@openssh.com,aes256-gcm@openssh.com,aes128-gcm@openssh.com,aes256-ctr,aes192-ctr,aes128-ctr
MACs hmac-sha2-512-etm@openssh.com,hmac-sha2-256-etm@openssh.com,hmac-sha2-512,hmac-sha2-256
KexAlgorithms curve25519-sha256,curve25519-sha256@libssh.org,diffie-hellman-group-exchange-sha256
EOF
    
    # Test configuration
    sshd -t
    
    if [ $? -eq 0 ]; then
        systemctl restart sshd
        log "SSH hardened successfully"
    else
        log_error "SSH configuration error. Check /etc/ssh/sshd_config"
        exit 1
    fi
}

###############################################################################
# 4. User and Access Control
###############################################################################
harden_users() {
    log "Configuring user access controls..."
    
    # Set password policies
    apt install -y libpam-pwquality
    
    cat > /etc/security/pwquality.conf << 'EOF'
minlen = 12
dcredit = -1
ucredit = -1
ocredit = -1
lcredit = -1
maxrepeat = 3
maxsequence = 3
EOF
    
    # Configure login.defs
    sed -i 's/^PASS_MAX_DAYS.*/PASS_MAX_DAYS 90/' /etc/login.defs
    sed -i 's/^PASS_MIN_DAYS.*/PASS_MIN_DAYS 7/' /etc/login.defs
    sed -i 's/^PASS_WARN_AGE.*/PASS_WARN_AGE 14/' /etc/login.defs
    
    # Disable unused users
    for user in games news uucp proxy www-data backup list irc gnats; do
        if id "$user" &>/dev/null; then
            usermod -L "$user" 2>/dev/null || true
        fi
    done
    
    log "User access controls configured"
}

###############################################################################
# 5. File System Hardening
###############################################################################
harden_filesystem() {
    log "Hardening file system..."
    
    # Secure shared memory
    echo "tmpfs /run/shm tmpfs defaults,noexec,nosuid,nodev 0 0" >> /etc/fstab
    
    # Set permissions on sensitive files
    chmod 600 /etc/ssh/sshd_config
    chmod 644 /etc/passwd
    chmod 600 /etc/shadow
    chmod 600 /etc/gshadow
    chmod 644 /etc/group
    
    # Protect evidence directory
    if [ -d "/var/police_monitor/evidence" ]; then
        chmod 700 /var/police_monitor/evidence
        chown -R policeapp:policeapp /var/police_monitor
    fi
    
    # Disable core dumps
    echo "* hard core 0" >> /etc/security/limits.conf
    echo "ulimit -S -c 0 > /dev/null 2>&1" >> /etc/profile
    
    log "File system hardened"
}

###############################################################################
# 6. Kernel Hardening
###############################################################################
harden_kernel() {
    log "Applying kernel hardening parameters..."
    
    cat > /etc/sysctl.d/99-hardening.conf << 'EOF'
# IP Forwarding
net.ipv4.ip_forward = 0
net.ipv6.conf.all.forwarding = 0

# IP Spoofing protection
net.ipv4.conf.all.rp_filter = 1
net.ipv4.conf.default.rp_filter = 1

# Ignore ICMP redirects
net.ipv4.conf.all.accept_redirects = 0
net.ipv6.conf.all.accept_redirects = 0
net.ipv4.conf.default.accept_redirects = 0
net.ipv6.conf.default.accept_redirects = 0

# Ignore send redirects
net.ipv4.conf.all.send_redirects = 0
net.ipv4.conf.default.send_redirects = 0

# Disable source packet routing
net.ipv4.conf.all.accept_source_route = 0
net.ipv6.conf.all.accept_source_route = 0
net.ipv4.conf.default.accept_source_route = 0
net.ipv6.conf.default.accept_source_route = 0

# Log Martians
net.ipv4.conf.all.log_martians = 1
net.ipv4.icmp_ignore_bogus_error_responses = 1

# Ignore ICMP ping requests
net.ipv4.icmp_echo_ignore_all = 0
net.ipv4.icmp_echo_ignore_broadcasts = 1

# TCP/SYN cookies
net.ipv4.tcp_syncookies = 1
net.ipv4.tcp_max_syn_backlog = 2048
net.ipv4.tcp_synack_retries = 2
net.ipv4.tcp_syn_retries = 5

# Performance tuning
net.core.somaxconn = 65535
net.ipv4.tcp_max_tw_buckets = 1440000
net.ipv4.tcp_fin_timeout = 15
net.ipv4.tcp_keepalive_time = 300
net.ipv4.tcp_keepalive_probes = 5
net.ipv4.tcp_keepalive_intvl = 15

# File system protection
fs.protected_hardlinks = 1
fs.protected_symlinks = 1
fs.suid_dumpable = 0

# Kernel protection
kernel.dmesg_restrict = 1
kernel.kptr_restrict = 2
kernel.yama.ptrace_scope = 1
EOF
    
    # Apply settings
    sysctl -p /etc/sysctl.d/99-hardening.conf
    
    log "Kernel hardening applied"
}

###############################################################################
# 7. Security Tools Installation
###############################################################################
install_security_tools() {
    log "Installing security tools..."
    
    # Fail2Ban for brute force protection
    apt install -y fail2ban
    
    cat > /etc/fail2ban/jail.local << 'EOF'
[DEFAULT]
bantime = 3600
findtime = 600
maxretry = 5
destemail = security@police.gov.in
sendername = Fail2Ban
action = %(action_mwl)s

[sshd]
enabled = true
port = 22
filter = sshd
logpath = /var/log/auth.log
maxretry = 3
bantime = 7200

[nginx-http-auth]
enabled = true
filter = nginx-http-auth
logpath = /var/log/nginx/error.log
maxretry = 5

[nginx-limit-req]
enabled = true
filter = nginx-limit-req
logpath = /var/log/nginx/error.log
maxretry = 10
bantime = 600
EOF
    
    systemctl enable fail2ban
    systemctl restart fail2ban
    
    # AIDE (Advanced Intrusion Detection Environment)
    apt install -y aide
    aideinit
    
    # RKHunter (Rootkit detection)
    apt install -y rkhunter
    rkhunter --update
    rkhunter --propupd
    
    # ClamAV (Antivirus)
    apt install -y clamav clamav-daemon
    systemctl stop clamav-freshclam
    freshclam
    systemctl start clamav-freshclam
    systemctl enable clamav-daemon
    
    # Lynis (Security auditing)
    apt install -y lynis
    
    log "Security tools installed"
}

###############################################################################
# 8. Audit Logging
###############################################################################
configure_audit_logging() {
    log "Configuring audit logging..."
    
    apt install -y auditd audispd-plugins
    
    # Audit rules
    cat > /etc/audit/rules.d/hardening.rules << 'EOF'
# Remove any existing rules
-D

# Buffer Size
-b 8192

# Failure Mode
-f 1

# Audit system calls
-a always,exit -F arch=b64 -S adjtimex -S settimeofday -k time-change
-a always,exit -F arch=b32 -S adjtimex -S settimeofday -S stime -k time-change
-a always,exit -F arch=b64 -S clock_settime -k time-change
-a always,exit -F arch=b32 -S clock_settime -k time-change

# Monitor user/group modifications
-w /etc/group -p wa -k identity
-w /etc/passwd -p wa -k identity
-w /etc/gshadow -p wa -k identity
-w /etc/shadow -p wa -k identity

# Monitor authentication
-w /var/log/faillog -p wa -k logins
-w /var/log/lastlog -p wa -k logins
-w /var/log/tallylog -p wa -k logins

# Monitor network
-a always,exit -F arch=b64 -S sethostname -S setdomainname -k network_modifications
-a always,exit -F arch=b32 -S sethostname -S setdomainname -k network_modifications

# Monitor evidence directory
-w /var/police_monitor/evidence -p wa -k evidence_access

# Monitor configuration files
-w /etc/nginx/ -p wa -k nginx_config
-w /home/policeapp/police-station-monitor/.env -p wa -k app_config

# Make configuration immutable
-e 2
EOF
    
    # Restart auditd
    service auditd restart
    
    log "Audit logging configured"
}

###############################################################################
# 9. Network Security
###############################################################################
harden_network() {
    log "Configuring network security..."
    
    # Install and configure iptables persistent
    apt install -y iptables-persistent
    
    # Additional iptables rules for DDoS protection
    iptables -A INPUT -p tcp --dport 80 -m limit --limit 25/minute --limit-burst 100 -j ACCEPT
    iptables -A INPUT -p tcp --dport 443 -m limit --limit 25/minute --limit-burst 100 -j ACCEPT
    
    # Save rules
    netfilter-persistent save
    
    log "Network security configured"
}

###############################################################################
# 10. Application-Specific Hardening
###############################################################################
harden_application() {
    log "Hardening application configuration..."
    
    # Set Node.js security environment variables
    if [ -f "/home/policeapp/police-station-monitor/.env" ]; then
        # Ensure .env has restrictive permissions
        chmod 600 /home/policeapp/police-station-monitor/.env
        chown policeapp:policeapp /home/policeapp/police-station-monitor/.env
    fi
    
    # Configure PM2 startup
    su - policeapp -c "pm2 startup systemd -u policeapp --hp /home/policeapp"
    
    log "Application hardening complete"
}

###############################################################################
# 11. Security Scans
###############################################################################
run_security_scan() {
    log "Running security scans..."
    
    # Lynis audit
    log "Running Lynis security audit..."
    lynis audit system --quick --quiet | tee -a "$LOG_FILE"
    
    # RKHunter check
    log "Running rootkit check..."
    rkhunter --check --skip-keypress --report-warnings-only | tee -a "$LOG_FILE"
    
    # Check for vulnerable packages
    log "Checking for vulnerabilities..."
    apt list --upgradable 2>/dev/null | tee -a "$LOG_FILE"
    
    log "Security scans complete"
}

###############################################################################
# 12. Hardening Report
###############################################################################
generate_hardening_report() {
    log "Generating hardening report..."
    
    REPORT_FILE="/root/server-hardening-report-$(date +%Y%m%d).txt"
    
    cat > "$REPORT_FILE" << EOF
========================================
Server Hardening Report
========================================
Date: $(date)
Hostname: $(hostname)
IP Address: $(hostname -I)

Hardening Steps Completed:
--------------------------
[✓] System updates configured
[✓] Firewall enabled and configured
[✓] SSH hardened
[✓] User access controls applied
[✓] File system hardened
[✓] Kernel parameters optimized
[✓] Security tools installed
[✓] Audit logging configured
[✓] Network security enhanced
[✓] Application hardened

Security Tools Installed:
-------------------------
- Fail2Ban: $(fail2ban-client version)
- AIDE: $(aide --version 2>&1 | head -n1)
- RKHunter: $(rkhunter --version | head -n1)
- ClamAV: $(clamscan --version)
- Auditd: $(auditctl -v)

Firewall Status:
----------------
$(ufw status verbose)

Open Ports:
-----------
$(ss -tunlp)

Failed Login Attempts:
----------------------
$(grep "Failed password" /var/log/auth.log | tail -n 10)

Recommendations:
----------------
1. Review and customize firewall rules for your specific needs
2. Configure Fail2Ban email notifications
3. Schedule regular security audits (weekly)
4. Keep system and packages updated
5. Monitor logs daily for suspicious activities
6. Regular backups of critical data
7. Implement intrusion detection system (IDS)
8. Conduct regular penetration testing

Next Steps:
-----------
1. Review this report
2. Test all services
3. Update documentation
4. Schedule next security audit
5. Train team on security procedures

========================================
Full log available at: $LOG_FILE
========================================
EOF
    
    cat "$REPORT_FILE"
    
    log "Hardening report saved to: $REPORT_FILE"
}

###############################################################################
# Main Execution
###############################################################################
main() {
    log "=========================================="
    log "Server Hardening Script Started"
    log "=========================================="
    
    harden_system_updates
    harden_firewall
    harden_ssh
    harden_users
    harden_filesystem
    harden_kernel
    install_security_tools
    configure_audit_logging
    harden_network
    harden_application
    run_security_scan
    generate_hardening_report
    
    log "=========================================="
    log "Server Hardening Completed Successfully"
    log "=========================================="
    log ""
    log "IMPORTANT: Test all services before production deployment"
    log "Review the hardening report at /root/server-hardening-report-*.txt"
    log "Full log available at: $LOG_FILE"
}

# Execute main function
main

exit 0
