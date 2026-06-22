import { Resend } from 'resend';
import { supabase } from './supabase';
import type { MatchingResult } from './donor-matching';
import nodemailer from 'nodemailer';

// Use Resend if a real API key is provided, otherwise fallback to Nodemailer
let resendApiKey = process.env.RESEND_API_KEY;
if (resendApiKey === 'YOUR_RESEND_API_KEY' || resendApiKey === 'your_resend_api_key_here') {
  resendApiKey = undefined;
}
const resend = resendApiKey ? new Resend(resendApiKey) : null;

// Fallback transporter
const gmailUser = process.env.GMAIL_USER;
const gmailPassword = process.env.GMAIL_APP_PASSWORD;
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: { user: gmailUser, pass: gmailPassword },
});

export interface EmergencyRequestData {
  id: string; // The database UUID of the request
  bloodGroup: string;
  hospitalName: string;
  city: string;
  patientName: string;
  unitsNeeded: number;
  contactNumber: string;
  priority: string;
}

export class NotificationService {
  /**
   * Generates the HTML template for the emergency email
   */
  static generateEmailHtml(request: EmergencyRequestData, donorId: string): string {
    // Generate a secure, trackable response link
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const responseLink = `${baseUrl}/response/${request.id}?donor=${donorId}`;

    return `
      <div style="font-family: Arial, sans-serif; padding: 20px; border: 2px solid #ef4444; border-radius: 10px; max-width: 600px; margin: 0 auto; background-color: #ffffff;">
        <h2 style="color: #ef4444; text-align: center; font-size: 24px; margin-bottom: 20px;">
          🚨 URGENT: ${request.bloodGroup} Blood Needed!
        </h2>
        <div style="background-color: #fef2f2; padding: 20px; border-radius: 8px; margin-bottom: 25px; border-left: 4px solid #ef4444;">
          <p style="margin: 8px 0; font-size: 16px;"><strong>Patient Name:</strong> ${request.patientName}</p>
          <p style="margin: 8px 0; font-size: 16px;"><strong>Blood Group:</strong> <span style="color: #ef4444; font-weight: bold; font-size: 20px;">${request.bloodGroup}</span></p>
          <p style="margin: 8px 0; font-size: 16px;"><strong>Units Needed:</strong> ${request.unitsNeeded}</p>
          <p style="margin: 8px 0; font-size: 16px;"><strong>Hospital:</strong> ${request.hospitalName}, ${request.city}</p>
          <p style="margin: 8px 0; font-size: 16px;"><strong>Priority:</strong> <span style="text-transform: uppercase; font-weight: bold;">${request.priority}</span></p>
        </div>
        
        <p style="text-align: center; font-size: 16px; color: #475569; margin-bottom: 25px;">
          You have been identified as an eligible matching donor based on your profile and location. 
          If you are able to help, please respond immediately.
        </p>

        <div style="text-align: center; margin-bottom: 20px;">
          <a href="${responseLink}" style="background-color: #ef4444; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block; font-size: 18px; box-shadow: 0 4px 6px rgba(239, 68, 68, 0.2);">
            View & Respond to Request
          </a>
        </div>
        
        <p style="text-align: center; font-size: 14px; color: #94a3b8; margin-top: 30px; border-top: 1px solid #e2e8f0; padding-top: 15px;">
          This is an automated emergency broadcast from BloodLine.<br/>
          To stop receiving these alerts, you can update your active donor status in your dashboard.
        </p>
      </div>
    `;
  }

  /**
   * Dispatch notifications to all matching donors and log them to the database
   */
  static async dispatchNotifications(
    matches: MatchingResult[], 
    request: EmergencyRequestData,
    supabaseClient: any // Pass authenticated server client
  ) {
    console.log(`Starting dispatch to ${matches.length} matches for request ${request.id}`);
    
    let notificationsCreated = 0;
    let emailsSent = 0;
    let emailsFailed = 0;

    for (const match of matches) {
      if (!match.email) continue;

      // 1. Log pending notification in the database
      console.log(`Creating pending notification record for donor: ${match.id}`);
      const { data: notification, error: dbError } = await supabaseClient
        .from('notifications')
        .insert({
          request_id: request.id,
          donor_id: match.id,
          channel: 'email',
          status: 'pending'
        })
        .select()
        .single();

      if (dbError || !notification) {
        console.error(`Failed to create notification log for donor ${match.id}. Error:`, dbError);
        console.error("Make sure 'supabase-migration-notifications.sql' has been executed in Supabase.");
        continue;
      }

      notificationsCreated++;
      console.log(`Notification record created. Attempting to send email to ${match.email}...`);

      // 2. Attempt to send email
      const htmlContent = this.generateEmailHtml(request, match.id);
      let isSuccess = false;
      let providerId = null;

      try {
        if (resendApiKey && resend) {
          console.log(`Sending via Resend API to: ${match.email}`);
          // Send via Resend
          const { data, error } = await resend.emails.send({
            from: 'BloodLine Emergency <emergency@updates.bloodline.com>',
            to: match.email,
            subject: `🚨 URGENT: ${request.bloodGroup} Blood Needed!`,
            html: htmlContent,
          });

          if (error) {
            console.error("Resend API Error:", error);
            throw error;
          }
          console.log(`Email successfully sent via Resend. Provider ID: ${data?.id}`);
          isSuccess = true;
          providerId = data?.id;
        } else if (gmailUser && gmailPassword) {
          console.log(`Sending via Nodemailer (Gmail) to: ${match.email}`);
          // Fallback to Nodemailer
          const info = await transporter.sendMail({
            from: `"Blood Connect Emergency" <${gmailUser}>`,
            to: match.email,
            subject: `🚨 URGENT: ${request.bloodGroup} Blood Needed!`,
            html: htmlContent,
          });
          console.log(`Email successfully sent via Nodemailer. Message ID: ${info.messageId}`);
          isSuccess = true;
          providerId = info.messageId;
        } else {
          console.warn(`No email provider configured! Neither RESEND_API_KEY nor GMAIL_APP_PASSWORD are set. Skipping email to ${match.email}.`);
        }
      } catch (err) {
        console.error(`Exception while sending email to ${match.email}:`, err);
      }

      if (isSuccess) {
        emailsSent++;
      } else {
        emailsFailed++;
      }

      // 3. Update notification status in database
      await supabaseClient
        .from('notifications')
        .update({
          status: isSuccess ? 'sent' : 'failed',
          metadata: { providerId },
          delivered_at: isSuccess ? new Date().toISOString() : null
        })
        .eq('id', notification.id);
      
      // 4. SMS Ready Architecture (Placeholder)
      if (match.phone && isSuccess) {
        // await SMSService.send(match.phone, "URGENT Blood Request...")
      }
    }

    return {
      donorsMatched: matches.length,
      notificationsCreated,
      emailsSent,
      emailsFailed
    };
  }

  /**
   * Notify pending donors that a request has been cancelled
   */
  static async sendCancellationNotices(
    donors: { id: string; email: string }[],
    request: { id: string; patientName: string; bloodGroup: string; reason?: string }
  ) {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

    for (const donor of donors) {
      if (!donor.email) continue;

      const html = `
        <div style="font-family: Arial, sans-serif; padding: 20px; border: 2px solid #94a3b8; border-radius: 10px; max-width: 600px; margin: 0 auto; background-color: #ffffff;">
          <h2 style="color: #475569; text-align: center; font-size: 22px; margin-bottom: 16px;">
            🔔 Blood Request Update
          </h2>
          <div style="background-color: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 20px; border-left: 4px solid #94a3b8;">
            <p style="margin: 8px 0; font-size: 15px;"><strong>Patient Name:</strong> ${request.patientName}</p>
            <p style="margin: 8px 0; font-size: 15px;"><strong>Blood Group:</strong> ${request.bloodGroup}</p>
            <p style="margin: 8px 0; font-size: 15px; color: #64748b;">
              <strong>Status:</strong> <span style="color: #ef4444;">Request Cancelled</span>
            </p>
            ${request.reason ? `<p style="margin: 8px 0; font-size: 14px; color: #64748b;"><strong>Reason:</strong> ${request.reason}</p>` : ''}
          </div>
          <p style="font-size: 14px; color: #64748b; text-align: center;">
            The emergency blood request you were matched with has been cancelled by the requester.<br/>
            No further action is needed from you. Thank you for your willingness to help!
          </p>
          <p style="text-align: center; font-size: 13px; color: #94a3b8; margin-top: 24px; border-top: 1px solid #e2e8f0; padding-top: 16px;">
            BloodLine — Connecting Lives
          </p>
        </div>
      `;

      try {
        if (resendApiKey && resend) {
          await resend.emails.send({
            from: 'BloodLine <emergency@updates.bloodline.com>',
            to: donor.email,
            subject: `Request Cancelled: ${request.bloodGroup} Blood Request`,
            html,
          });
          console.log(`[CANCEL NOTICE] Sent cancellation email to ${donor.email}`);
        } else if (gmailUser && gmailPassword) {
          await transporter.sendMail({
            from: `"Blood Connect" <${gmailUser}>`,
            to: donor.email,
            subject: `Request Cancelled: ${request.bloodGroup} Blood Request`,
            html,
          });
          console.log(`[CANCEL NOTICE] Sent cancellation email via Gmail to ${donor.email}`);
        }
      } catch (err) {
        console.error(`[CANCEL NOTICE] Failed to send to ${donor.email}:`, err);
      }
    }
  }
}
