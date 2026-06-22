import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Donor } from '@/types';
import { format } from 'date-fns';

export const generateDonorReport = (donor: Donor) => {
    try {
        const doc = new jsPDF();
        const pageWidth = doc.internal.pageSize.getWidth();

        // Branding
        doc.setFillColor(220, 38, 38); // Red-600
        doc.rect(0, 0, pageWidth, 40, 'F');
        
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(24);
        doc.setFont('helvetica', 'bold');
        doc.text('BLOOD LINE', 15, 25);
        
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text('Final Donor Verification Report', 15, 33);
        
        doc.text(`Report ID: ${donor.id.substring(0, 8).toUpperCase()}`, pageWidth - 15, 20, { align: 'right' });
        doc.text(`Generated: ${format(new Date(), 'PPP p')}`, pageWidth - 15, 27, { align: 'right' });

        // Section A: Personal Information
        doc.setTextColor(30, 41, 59); // Slate-800
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text('A. PERSONAL INFORMATION', 15, 55);
        
        const safeFormatDate = (dateStr: string | undefined | null) => {
            try {
                return dateStr ? format(new Date(dateStr), 'PPP p') : 'N/A';
            } catch (e) {
                return 'N/A';
            }
        };

        const safeJoin = (arr: any, fallback: string) => {
            if (!arr) return fallback;
            if (Array.isArray(arr)) return arr.length > 0 ? arr.join(', ') : fallback;
            if (typeof arr === 'string') return arr;
            return JSON.stringify(arr);
        };

        const personalInfo = [
            ['Full Name', donor.full_name || 'N/A'],
            ['Age', donor.age?.toString() || 'N/A'],
            ['Weight', donor.weight ? `${donor.weight} kg` : 'N/A'],
            ['Blood Group', donor.blood_group || 'N/A'],
            ['Phone Number', donor.phone || 'N/A'],
            ['Email', donor.email || 'N/A'],
            ['City', donor.city || 'N/A'],
            ['Registration Date', safeFormatDate(donor.created_at)]
        ];

        autoTable(doc, {
            startY: 60,
            head: [['Field', 'Details']],
            body: personalInfo,
            theme: 'striped',
            headStyles: { fillColor: [71, 85, 105] },
            margin: { left: 15, right: 15 }
        });

        // Section B: Medical Verification Details
        const nextY = (doc as any).lastAutoTable.finalY + 15;
        doc.text('B. MEDICAL VERIFICATION DETAILS', 15, nextY);
        
        const medicalDetails = [
            ['Hemoglobin Level', donor.hemoglobin_level ? `${donor.hemoglobin_level} g/dL` : 'N/A'],
            ['Last Donation Date', safeFormatDate(donor.last_donation_date)],
            ['Medical Conditions', safeJoin(donor.medical_conditions, 'None Detected')]
        ];

        autoTable(doc, {
            startY: nextY + 5,
            head: [['Parameter', 'Verification Result']],
            body: medicalDetails,
            theme: 'grid',
            headStyles: { fillColor: [71, 85, 105] },
            margin: { left: 15, right: 15 }
        });

        // Section C: AI Analysis Results
        const aiY = (doc as any).lastAutoTable.finalY + 15;
        doc.text('C. AI ANALYSIS RESULTS', 15, aiY);
        
        const aiResults = [
            ['Eligibility Status', donor.final_status || 'Pending'],
            ['AI Confidence Score', donor.ai_confidence_score ? `${(donor.ai_confidence_score * 100).toFixed(1)}%` : 'N/A'],
            ['Risk Flags', safeJoin(donor.risk_flags, 'No significant risks')],
            ['Verification Timestamp', safeFormatDate(donor.verification_timestamp)]
        ];

        autoTable(doc, {
            startY: aiY + 5,
            head: [['Analysis Item', 'AI Finding']],
            body: aiResults,
            theme: 'striped',
            headStyles: { fillColor: [71, 85, 105] },
            margin: { left: 15, right: 15 }
        });

        // Section D: Decision Reasons & Recommendations
        const reasonY = (doc as any).lastAutoTable.finalY + 15;
        doc.text('D. DECISION REASONS & RECOMMENDATIONS', 15, reasonY);
        
        const finalNotes = [
            ['AI Remarks / Decision', donor.ai_remarks || donor.admin_remarks || 'Compliant with donation standards.'],
            ['Recommendations', safeJoin(donor.recommendations, 'Proceed with donation.')]
        ];

        autoTable(doc, {
            startY: reasonY + 5,
            head: [['Category', 'Details']],
            body: finalNotes,
            theme: 'grid',
            headStyles: { fillColor: [71, 85, 105] },
            styles: { cellPadding: 5 },
            margin: { left: 15, right: 15 }
        });

        // Final Status Box
        const statusY = (doc as any).lastAutoTable.finalY + 15;
        const statusColor = 
            donor.final_status === 'Eligible' ? [16, 185, 129] : 
            donor.final_status === 'Temporarily Unfit' ? [245, 158, 11] :
            donor.final_status === 'Permanently Unfit' ? [239, 68, 68] : [100, 116, 139];

        doc.setFillColor(statusColor[0], statusColor[1], statusColor[2]);
        doc.rect(15, statusY, pageWidth - 30, 20, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(12);
        doc.text(`FINAL STATUS: ${donor.final_status?.toUpperCase() || 'PENDING'}`, pageWidth / 2, statusY + 13, { align: 'center' });

        // Footer
        doc.setTextColor(148, 163, 184);
        doc.setFontSize(8);
        doc.text('This is a computer-generated report. Reviewed by Blood Line AI Verification System.', pageWidth / 2, doc.internal.pageSize.getHeight() - 10, { align: 'center' });

        doc.save(`Donor_Report_${donor.full_name?.replace(' ', '_') || 'Verification'}.pdf`);
    } catch (error) {
        console.error("PDF Generation Error:", error);
        alert("Failed to generate PDF. Check console for details.");
    }
};
