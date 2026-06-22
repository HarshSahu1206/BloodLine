import nodemailer from 'nodemailer';

const gmailUser = process.env.GMAIL_USER;
const gmailPassword = process.env.GMAIL_APP_PASSWORD;

// Initialize Nodemailer with Gmail
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: gmailUser,
    pass: gmailPassword,
  },
});

export async function sendEmergencyEmail(toEmail: string, emergencyData: {
  bloodGroup: string;
  hospitalName: string;
  city: string;
  patientName: string;
  unitsNeeded: number;
  contactNumber: string;
}) {
  try {
    if (!gmailUser || !gmailPassword) {
      console.warn("⚠️ GMAIL_USER or GMAIL_APP_PASSWORD is missing in .env.local. Skipping email to:", toEmail);
      return false;
    }

    const info = await transporter.sendMail({
      from: `"Blood Connect Emergency" <${gmailUser}>`, 
      to: toEmail,
      subject: `🚨 URGENT: ${emergencyData.bloodGroup} Blood Needed!`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; border: 2px solid #ef4444; border-radius: 10px; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #ef4444; text-align: center; font-size: 24px; margin-bottom: 20px;">
            🚨 URGENT BLOOD REQUEST
          </h2>
          <div style="background-color: #fef2f2; padding: 15px; border-radius: 8px; margin-bottom: 20px;">
            <p style="margin: 5px 0;"><strong>Blood Group:</strong> <span style="color: #ef4444; font-weight: bold; font-size: 18px;">${emergencyData.bloodGroup}</span></p>
            <p style="margin: 5px 0;"><strong>Units Needed:</strong> ${emergencyData.unitsNeeded}</p>
            <p style="margin: 5px 0;"><strong>Hospital:</strong> ${emergencyData.hospitalName}, ${emergencyData.city}</p>
            <p style="margin: 5px 0;"><strong>Patient Name:</strong> ${emergencyData.patientName}</p>
          </div>
          <p style="text-align: center; font-size: 16px;">
            You have been selected as a top match. If you are eligible and available to donate, please contact the family immediately.
          </p>
          <div style="text-align: center; margin-top: 20px;">
            <a href="tel:${emergencyData.contactNumber}" style="background-color: #ef4444; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
              Call: ${emergencyData.contactNumber}
            </a>
          </div>
        </div>
      `,
    });

    console.log("-----------------------------------------");
    console.log(`✅ Real Email successfully sent to: ${toEmail} via Gmail!`);
    console.log("Message ID:", info.messageId);
    console.log("-----------------------------------------");
    
    return true;
  } catch (error) {
    console.error("Failed to send emergency email via Gmail:", error);
    return false;
  }
}
