import nodemailer from 'nodemailer';
import { google } from 'googleapis';
import { logError, logInfo } from './logger';

// Email configuration
interface EmailConfig {
  host: string;
  port: number;
  secure: boolean;
  auth: {
    user: string;
    pass: string;
  };
}

class EmailService {
  private transporter: nodemailer.Transporter;
  private config: EmailConfig;

  constructor() {
    this.config = {
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER || '',
        pass: process.env.SMTP_PASS || ''
      }
    };

    this.initializeTransporter();
  }

  private initializeTransporter() {
    try {
      this.transporter = nodemailer.createTransport(this.config);
      
      // Verify connection
      this.transporter.verify((error, success) => {
        if (error) {
          logError('Email transporter verification failed:', error);
        } else {
          logInfo('Email transporter verified successfully');
        }
      });
    } catch (error) {
      logError('Failed to initialize email transporter:', error);
      // Create a fallback transporter that logs instead of sending
      this.transporter = nodemailer.createTransport({
        jsonTransport: true
      });
    }
  }

  // Send verification email
  async sendVerificationEmail(email: string, code: string, fullName: string): Promise<void> {
    try {
      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Verify Your Email</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              line-height: 1.6;
              color: #333;
              max-width: 600px;
              margin: 0 auto;
              padding: 20px;
            }
            .container {
              background: #f9f9f9;
              border-radius: 8px;
              padding: 30px;
              text-align: center;
            }
            .code {
              font-size: 36px;
              font-weight: bold;
              color: #4F46E5;
              letter-spacing: 8px;
              padding: 20px;
              background: white;
              border-radius: 8px;
              margin: 20px 0;
              display: inline-block;
            }
            .button {
              display: inline-block;
              padding: 14px 28px;
              background: #4F46E5;
              color: white;
              text-decoration: none;
              border-radius: 6px;
              font-weight: bold;
              margin: 20px 0;
            }
            .footer {
              margin-top: 30px;
              font-size: 14px;
              color: #666;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <h1>Welcome to Our Store, ${fullName}! 🎉</h1>
            <p>Thank you for registering. Please verify your email address to get started.</p>
            <p>Your verification code is:</p>
            <div class="code">${code}</div>
            <p>Or click the button below:</p>
            <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/verify?email=${email}&code=${code}" class="button">
              Verify Email
            </a>
            <p>This code will expire in <strong>10 minutes</strong>.</p>
            <div class="footer">
              <p>If you didn't create an account, please ignore this email.</p>
              <p>&copy; ${new Date().getFullYear()} Your Store. All rights reserved.</p>
            </div>
          </div>
        </body>
        </html>
      `;

      await this.transporter.sendMail({
        from: `"Your Store" <${process.env.SMTP_USER}>`,
        to: email,
        subject: 'Verify Your Email Address',
        html
      });

      logInfo(`Verification email sent to ${email}`);
    } catch (error) {
      logError(`Failed to send verification email to ${email}:`, error);
      throw new Error('Failed to send verification email');
    }
  }

  // Send password reset email
  async sendPasswordResetEmail(email: string, token: string, fullName: string): Promise<void> {
    try {
      const resetLink = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password?token=${token}`;
      
      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Reset Your Password</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              line-height: 1.6;
              color: #333;
              max-width: 600px;
              margin: 0 auto;
              padding: 20px;
            }
            .container {
              background: #f9f9f9;
              border-radius: 8px;
              padding: 30px;
              text-align: center;
            }
            .button {
              display: inline-block;
              padding: 14px 28px;
              background: #4F46E5;
              color: white;
              text-decoration: none;
              border-radius: 6px;
              font-weight: bold;
              margin: 20px 0;
            }
            .footer {
              margin-top: 30px;
              font-size: 14px;
              color: #666;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <h1>Reset Your Password</h1>
            <p>Hello ${fullName},</p>
            <p>We received a request to reset your password. Click the button below to set a new password:</p>
            <a href="${resetLink}" class="button">Reset Password</a>
            <p>This link will expire in <strong>1 hour</strong>.</p>
            <p>If you didn't request this, please ignore this email.</p>
            <div class="footer">
              <p>&copy; ${new Date().getFullYear()} Your Store. All rights reserved.</p>
            </div>
          </div>
        </body>
        </html>
      `;

      await this.transporter.sendMail({
        from: `"Your Store" <${process.env.SMTP_USER}>`,
        to: email,
        subject: 'Reset Your Password',
        html
      });

      logInfo(`Password reset email sent to ${email}`);
    } catch (error) {
      logError(`Failed to send password reset email to ${email}:`, error);
      throw new Error('Failed to send password reset email');
    }
  }

  // Send order confirmation email
  async sendOrderConfirmation(email: string, orderNumber: string, total: number, items: any[]): Promise<void> {
    try {
      const itemsHtml = items.map(item => `
        <tr>
          <td>${item.product.name}</td>
          <td>${item.quantity}</td>
          <td>$${item.price.toFixed(2)}</td>
          <td>$${item.total.toFixed(2)}</td>
        </tr>
      `).join('');

      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Order Confirmation</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              line-height: 1.6;
              color: #333;
              max-width: 600px;
              margin: 0 auto;
              padding: 20px;
            }
            .container {
              background: #f9f9f9;
              border-radius: 8px;
              padding: 30px;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin: 20px 0;
            }
            th, td {
              padding: 12px;
              text-align: left;
              border-bottom: 1px solid #ddd;
            }
            th {
              background: #4F46E5;
              color: white;
            }
            .total {
              font-size: 20px;
              font-weight: bold;
              text-align: right;
              padding: 20px 0;
            }
            .footer {
              margin-top: 30px;
              font-size: 14px;
              color: #666;
              text-align: center;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <h1>Order Confirmation</h1>
            <p>Thank you for your order!</p>
            <p><strong>Order Number:</strong> ${orderNumber}</p>
            
            <h3>Order Details</h3>
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Quantity</th>
                  <th>Price</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                ${itemsHtml}
              </tbody>
            </table>
            
            <div class="total">
              Total: $${total.toFixed(2)}
            </div>
            
            <p>We'll send you tracking information once your order ships.</p>
            <div class="footer">
              <p>&copy; ${new Date().getFullYear()} Your Store. All rights reserved.</p>
            </div>
          </div>
        </body>
        </html>
      `;

      await this.transporter.sendMail({
        from: `"Your Store" <${process.env.SMTP_USER}>`,
        to: email,
        subject: `Order Confirmation #${orderNumber}`,
        html
      });

      logInfo(`Order confirmation email sent to ${email}`);
    } catch (error) {
      logError(`Failed to send order confirmation to ${email}:`, error);
      throw new Error('Failed to send order confirmation');
    }
  }

  // Send welcome email
  async sendWelcomeEmail(email: string, fullName: string): Promise<void> {
    try {
      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Welcome!</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              line-height: 1.6;
              color: #333;
              max-width: 600px;
              margin: 0 auto;
              padding: 20px;
            }
            .container {
              background: #f9f9f9;
              border-radius: 8px;
              padding: 30px;
              text-align: center;
            }
            .footer {
              margin-top: 30px;
              font-size: 14px;
              color: #666;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <h1>Welcome to Our Store! 🎉</h1>
            <p>Hello ${fullName},</p>
            <p>Thank you for joining our community! We're excited to have you on board.</p>
            <p>Start exploring our collection and discover amazing products.</p>
            <p>Happy Shopping!</p>
            <div class="footer">
              <p>&copy; ${new Date().getFullYear()} Your Store. All rights reserved.</p>
            </div>
          </div>
        </body>
        </html>
      `;

      await this.transporter.sendMail({
        from: `"Your Store" <${process.env.SMTP_USER}>`,
        to: email,
        subject: 'Welcome to Our Store! 🎉',
        html
      });

      logInfo(`Welcome email sent to ${email}`);
    } catch (error) {
      logError(`Failed to send welcome email to ${email}:`, error);
      // Don't throw, welcome email is not critical
    }
  }

  // Send bulk email (for newsletters, promotions)
  async sendBulkEmail(recipients: string[], subject: string, html: string): Promise<void> {
    try {
      // For bulk emails, use BCC to avoid exposing emails
      await this.transporter.sendMail({
        from: `"Your Store" <${process.env.SMTP_USER}>`,
        bcc: recipients,
        subject,
        html
      });

      logInfo(`Bulk email sent to ${recipients.length} recipients`);
    } catch (error) {
      logError('Failed to send bulk email:', error);
      throw new Error('Failed to send bulk email');
    }
  }
}

// Export singleton instance
export const emailService = new EmailService();
export default emailService;