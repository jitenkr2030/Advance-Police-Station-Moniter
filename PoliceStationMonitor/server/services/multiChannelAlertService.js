/**
 * Multi-Channel Alert Service
 * Supports SMS, Email, WhatsApp, Push Notifications
 * For police station monitoring alerts
 */

const nodemailer = require('nodemailer');
const axios = require('axios');
const { EventEmitter } = require('events');

class MultiChannelAlertService extends EventEmitter {
    constructor(database, config = {}) {
        super();
        this.db = database;
        this.config = config;
        this.initializeChannels();
    }

    /**
     * Initialize alert channels
     */
    initializeChannels() {
        // Email configuration
        this.emailTransporter = nodemailer.createTransporter({
            host: process.env.SMTP_HOST || 'smtp.gmail.com',
            port: process.env.SMTP_PORT || 587,
            secure: false,
            auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS
            }
        });

        // SMS configuration (Twilio, MSG91, etc.)
        this.smsConfig = {
            provider: process.env.SMS_PROVIDER || 'twilio',
            apiKey: process.env.SMS_API_KEY,
            apiSecret: process.env.SMS_API_SECRET,
            senderId: process.env.SMS_SENDER_ID
        };

        // WhatsApp configuration (Twilio, WhatsApp Business API)
        this.whatsappConfig = {
            provider: process.env.WHATSAPP_PROVIDER || 'twilio',
            apiKey: process.env.WHATSAPP_API_KEY,
            apiSecret: process.env.WHATSAPP_API_SECRET,
            fromNumber: process.env.WHATSAPP_FROM_NUMBER
        };

        // Push notification configuration (Firebase)
        this.pushConfig = {
            serverKey: process.env.FIREBASE_SERVER_KEY,
            apiUrl: 'https://fcm.googleapis.com/fcm/send'
        };

        console.log('[AlertService] Multi-channel alert service initialized');
    }

    /**
     * Send alert through multiple channels
     * @param {Object} alertData - Alert information
     * @param {Array} channels - Channels to use ['email', 'sms', 'whatsapp', 'push']
     * @param {Array} recipients - Recipient details
     */
    async sendAlert(alertData, channels = ['email'], recipients = []) {
        try {
            const {
                type,           // Alert type: DEVICE_OFFLINE, CCTV_DOWN, etc.
                severity,       // CRITICAL, HIGH, MEDIUM, LOW, INFO
                message,        // Alert message
                stationId,
                deviceId,
                metadata
            } = alertData;

            // Get recipients from database if not provided
            if (recipients.length === 0) {
                recipients = await this.getAlertRecipients(type, severity, stationId);
            }

            const results = [];

            // Send through each channel
            for (const channel of channels) {
                try {
                    let result;
                    
                    switch (channel) {
                        case 'email':
                            result = await this.sendEmailAlert(alertData, recipients);
                            break;
                        case 'sms':
                            result = await this.sendSMSAlert(alertData, recipients);
                            break;
                        case 'whatsapp':
                            result = await this.sendWhatsAppAlert(alertData, recipients);
                            break;
                        case 'push':
                            result = await this.sendPushNotification(alertData, recipients);
                            break;
                        default:
                            console.warn(`[AlertService] Unknown channel: ${channel}`);
                    }

                    results.push({
                        channel,
                        success: result ? result.success : false,
                        result
                    });

                } catch (error) {
                    console.error(`[AlertService] Error sending ${channel} alert:`, error);
                    results.push({
                        channel,
                        success: false,
                        error: error.message
                    });
                }
            }

            // Log alert
            await this.logAlert({
                ...alertData,
                channels,
                recipients: recipients.map(r => ({ email: r.email, phone: r.phone })),
                results,
                timestamp: new Date()
            });

            this.emit('alertSent', { alertData, results });

            return {
                success: results.some(r => r.success),
                results
            };

        } catch (error) {
            console.error('[AlertService] Error sending alert:', error);
            throw error;
        }
    }

    /**
     * Send email alert
     */
    async sendEmailAlert(alertData, recipients) {
        try {
            const { type, severity, message, stationId, deviceId, metadata } = alertData;

            const emailRecipients = recipients
                .filter(r => r.email)
                .map(r => r.email);

            if (emailRecipients.length === 0) {
                return { success: false, reason: 'No email recipients' };
            }

            const severityColors = {
                CRITICAL: '#FF0000',
                HIGH: '#FF6600',
                MEDIUM: '#FFAA00',
                LOW: '#FFFF00',
                INFO: '#0088FF'
            };

            const htmlContent = `
                <!DOCTYPE html>
                <html>
                <head>
                    <style>
                        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                        .header { background: ${severityColors[severity]}; color: white; padding: 20px; border-radius: 5px 5px 0 0; }
                        .content { background: #f9f9f9; padding: 20px; border: 1px solid #ddd; }
                        .footer { background: #333; color: white; padding: 10px; text-align: center; border-radius: 0 0 5px 5px; }
                        .detail { margin: 10px 0; padding: 10px; background: white; border-left: 4px solid ${severityColors[severity]}; }
                        .label { font-weight: bold; color: #555; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header">
                            <h2>🚨 Police Station Alert - ${severity}</h2>
                        </div>
                        <div class="content">
                            <div class="detail">
                                <p class="label">Alert Type:</p>
                                <p>${type}</p>
                            </div>
                            <div class="detail">
                                <p class="label">Message:</p>
                                <p>${message}</p>
                            </div>
                            <div class="detail">
                                <p class="label">Station ID:</p>
                                <p>${stationId || 'N/A'}</p>
                            </div>
                            <div class="detail">
                                <p class="label">Device ID:</p>
                                <p>${deviceId || 'N/A'}</p>
                            </div>
                            <div class="detail">
                                <p class="label">Timestamp:</p>
                                <p>${new Date().toLocaleString('en-IN')}</p>
                            </div>
                            ${metadata ? `
                            <div class="detail">
                                <p class="label">Additional Details:</p>
                                <pre>${JSON.stringify(metadata, null, 2)}</pre>
                            </div>
                            ` : ''}
                        </div>
                        <div class="footer">
                            <p>Police Station Remote Monitoring System</p>
                            <p style="font-size: 12px;">This is an automated alert. Do not reply to this email.</p>
                        </div>
                    </div>
                </body>
                </html>
            `;

            const mailOptions = {
                from: `"Police Monitoring System" <${process.env.SMTP_USER}>`,
                to: emailRecipients.join(', '),
                subject: `[${severity}] ${type} - Police Station Alert`,
                text: `${type}\n\n${message}\n\nStation: ${stationId}\nDevice: ${deviceId}\nTime: ${new Date().toLocaleString('en-IN')}`,
                html: htmlContent
            };

            const info = await this.emailTransporter.sendMail(mailOptions);

            console.log(`[AlertService] Email sent: ${info.messageId}`);

            return {
                success: true,
                messageId: info.messageId,
                recipients: emailRecipients.length
            };

        } catch (error) {
            console.error('[AlertService] Email error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Send SMS alert
     */
    async sendSMSAlert(alertData, recipients) {
        try {
            const { type, severity, message, stationId, deviceId } = alertData;

            const phoneRecipients = recipients
                .filter(r => r.phone)
                .map(r => r.phone);

            if (phoneRecipients.length === 0) {
                return { success: false, reason: 'No phone recipients' };
            }

            const smsText = `[${severity}] ${type}\n${message}\nStation: ${stationId}\nDevice: ${deviceId}\nTime: ${new Date().toLocaleTimeString('en-IN')}`;

            // Twilio SMS
            if (this.smsConfig.provider === 'twilio') {
                return await this.sendTwilioSMS(phoneRecipients, smsText);
            }

            // MSG91 (Indian SMS provider)
            if (this.smsConfig.provider === 'msg91') {
                return await this.sendMSG91SMS(phoneRecipients, smsText);
            }

            // Generic SMS API
            return await this.sendGenericSMS(phoneRecipients, smsText);

        } catch (error) {
            console.error('[AlertService] SMS error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Send SMS via Twilio
     */
    async sendTwilioSMS(phoneNumbers, message) {
        try {
            const accountSid = this.smsConfig.apiKey;
            const authToken = this.smsConfig.apiSecret;
            const fromNumber = this.smsConfig.senderId;

            const results = [];

            for (const toNumber of phoneNumbers) {
                const response = await axios.post(
                    `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
                    new URLSearchParams({
                        From: fromNumber,
                        To: toNumber,
                        Body: message
                    }),
                    {
                        auth: {
                            username: accountSid,
                            password: authToken
                        }
                    }
                );

                results.push({
                    phone: toNumber,
                    success: true,
                    sid: response.data.sid
                });
            }

            return {
                success: true,
                sent: results.length,
                results
            };

        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Send SMS via MSG91 (Indian provider)
     */
    async sendMSG91SMS(phoneNumbers, message) {
        try {
            const response = await axios.get('https://api.msg91.com/api/sendhttp.php', {
                params: {
                    authkey: this.smsConfig.apiKey,
                    mobiles: phoneNumbers.join(','),
                    message: message,
                    sender: this.smsConfig.senderId,
                    route: 4,
                    country: 91
                }
            });

            return {
                success: true,
                sent: phoneNumbers.length,
                response: response.data
            };

        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Send SMS via generic API
     */
    async sendGenericSMS(phoneNumbers, message) {
        // Placeholder for custom SMS API integration
        console.log('[AlertService] Generic SMS not configured');
        return {
            success: false,
            reason: 'SMS provider not configured'
        };
    }

    /**
     * Send WhatsApp alert
     */
    async sendWhatsAppAlert(alertData, recipients) {
        try {
            const { type, severity, message, stationId, deviceId } = alertData;

            const whatsappRecipients = recipients
                .filter(r => r.whatsapp || r.phone)
                .map(r => r.whatsapp || r.phone);

            if (whatsappRecipients.length === 0) {
                return { success: false, reason: 'No WhatsApp recipients' };
            }

            const whatsappText = `🚨 *Police Station Alert*\n\n*Severity:* ${severity}\n*Type:* ${type}\n*Message:* ${message}\n*Station:* ${stationId}\n*Device:* ${deviceId}\n*Time:* ${new Date().toLocaleString('en-IN')}`;

            // Twilio WhatsApp
            if (this.whatsappConfig.provider === 'twilio') {
                return await this.sendTwilioWhatsApp(whatsappRecipients, whatsappText);
            }

            // WhatsApp Business API
            return await this.sendWhatsAppBusiness(whatsappRecipients, whatsappText);

        } catch (error) {
            console.error('[AlertService] WhatsApp error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Send WhatsApp via Twilio
     */
    async sendTwilioWhatsApp(phoneNumbers, message) {
        try {
            const accountSid = this.whatsappConfig.apiKey;
            const authToken = this.whatsappConfig.apiSecret;
            const fromNumber = `whatsapp:${this.whatsappConfig.fromNumber}`;

            const results = [];

            for (const toNumber of phoneNumbers) {
                const response = await axios.post(
                    `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
                    new URLSearchParams({
                        From: fromNumber,
                        To: `whatsapp:${toNumber}`,
                        Body: message
                    }),
                    {
                        auth: {
                            username: accountSid,
                            password: authToken
                        }
                    }
                );

                results.push({
                    phone: toNumber,
                    success: true,
                    sid: response.data.sid
                });
            }

            return {
                success: true,
                sent: results.length,
                results
            };

        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Send WhatsApp via Business API
     */
    async sendWhatsAppBusiness(phoneNumbers, message) {
        // Placeholder for WhatsApp Business API integration
        console.log('[AlertService] WhatsApp Business API not configured');
        return {
            success: false,
            reason: 'WhatsApp provider not configured'
        };
    }

    /**
     * Send push notification (Firebase)
     */
    async sendPushNotification(alertData, recipients) {
        try {
            const { type, severity, message, stationId, deviceId, metadata } = alertData;

            const tokens = recipients
                .filter(r => r.fcmToken)
                .map(r => r.fcmToken);

            if (tokens.length === 0) {
                return { success: false, reason: 'No FCM tokens' };
            }

            const notification = {
                registration_ids: tokens,
                notification: {
                    title: `[${severity}] ${type}`,
                    body: message,
                    icon: 'police_badge',
                    sound: 'default',
                    badge: 1
                },
                data: {
                    type,
                    severity,
                    stationId: stationId || '',
                    deviceId: deviceId || '',
                    timestamp: new Date().toISOString(),
                    metadata: JSON.stringify(metadata || {})
                },
                priority: severity === 'CRITICAL' ? 'high' : 'normal'
            };

            const response = await axios.post(
                this.pushConfig.apiUrl,
                notification,
                {
                    headers: {
                        'Authorization': `key=${this.pushConfig.serverKey}`,
                        'Content-Type': 'application/json'
                    }
                }
            );

            return {
                success: response.data.success > 0,
                sent: response.data.success,
                failed: response.data.failure,
                results: response.data.results
            };

        } catch (error) {
            console.error('[AlertService] Push notification error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Get alert recipients based on alert type and severity
     */
    async getAlertRecipients(type, severity, stationId) {
        try {
            const AlertRecipient = this.db.model('AlertRecipient');

            // Get recipients for this alert type and severity
            const recipients = await AlertRecipient.find({
                $or: [
                    { alertTypes: type },
                    { alertTypes: 'ALL' }
                ],
                minSeverity: { $lte: this.getSeverityLevel(severity) },
                active: true,
                ...(stationId && { stations: stationId })
            });

            return recipients.map(r => ({
                email: r.email,
                phone: r.phone,
                whatsapp: r.whatsapp,
                fcmToken: r.fcmToken,
                name: r.name,
                role: r.role
            }));

        } catch (error) {
            console.error('[AlertService] Error getting recipients:', error);
            return [];
        }
    }

    /**
     * Get severity level for comparison
     */
    getSeverityLevel(severity) {
        const levels = {
            INFO: 1,
            LOW: 2,
            MEDIUM: 3,
            HIGH: 4,
            CRITICAL: 5
        };
        return levels[severity] || 1;
    }

    /**
     * Log alert to database
     */
    async logAlert(alertData) {
        try {
            const AlertLog = this.db.model('AlertLog');
            const log = new AlertLog(alertData);
            await log.save();
        } catch (error) {
            console.error('[AlertService] Error logging alert:', error);
        }
    }

    /**
     * Add alert recipient
     */
    async addRecipient(recipientData) {
        try {
            const AlertRecipient = this.db.model('AlertRecipient');
            const recipient = new AlertRecipient(recipientData);
            await recipient.save();
            return recipient;
        } catch (error) {
            console.error('[AlertService] Error adding recipient:', error);
            throw error;
        }
    }

    /**
     * Get alert statistics
     */
    async getAlertStats(filters = {}) {
        try {
            const AlertLog = this.db.model('AlertLog');

            const matchStage = {};
            if (filters.startDate) matchStage.timestamp = { $gte: new Date(filters.startDate) };
            if (filters.endDate) matchStage.timestamp = { ...matchStage.timestamp, $lte: new Date(filters.endDate) };
            if (filters.stationId) matchStage.stationId = filters.stationId;

            const stats = await AlertLog.aggregate([
                { $match: matchStage },
                {
                    $group: {
                        _id: {
                            type: '$type',
                            severity: '$severity'
                        },
                        count: { $sum: 1 },
                        successRate: {
                            $avg: {
                                $cond: [
                                    { $gt: [{ $size: { $filter: { input: '$results', cond: { $eq: ['$$this.success', true] } } } }, 0] },
                                    1,
                                    0
                                ]
                            }
                        }
                    }
                },
                { $sort: { count: -1 } }
            ]);

            return stats;

        } catch (error) {
            console.error('[AlertService] Error getting stats:', error);
            return [];
        }
    }
}

module.exports = MultiChannelAlertService;
