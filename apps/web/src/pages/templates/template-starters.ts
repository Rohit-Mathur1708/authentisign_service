/**
 * Rich starter HTML templates for each template category.
 * These provide professional, well-formatted boilerplate content
 * that users can customize in the Builder editor.
 */

const SHARED_STYLES = `font-family: 'Segoe UI', Arial, Helvetica, sans-serif; line-height: 1.7; color: #1a1a2e; padding: 48px 56px;`;
const HEADING_STYLE = `margin: 0 0 4px 0; font-weight: 700; color: #0f0e22;`;
const SECTION_HEADING = `font-size: 14px; font-weight: 700; color: #0f0e22; margin: 28px 0 10px 0; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 2px solid #6c63ff; padding-bottom: 6px;`;
const PARA_STYLE = `font-size: 12px; margin: 0 0 12px 0; text-align: justify;`;
const TABLE_STYLE = `width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 12px;`;
const TH_STYLE = `background: #f0eeff; padding: 10px 14px; text-align: left; font-weight: 600; color: #1a1a2e; border: 1px solid #d4d0f5;`;
const TD_STYLE = `padding: 10px 14px; border: 1px solid #e8e6f5; color: #333;`;
const SIGNATURE_BLOCK = `
<div style="margin-top: 40px; padding-top: 24px; border-top: 1px solid #e0e0e0;">
  <table style="width: 100%; border: none; border-collapse: collapse;">
    <tr>
      <td style="width: 48%; padding: 0; border: none; vertical-align: top;">
        <div style="margin-bottom: 8px; font-size: 11px; color: #888; text-transform: uppercase; letter-spacing: 0.5px;">Party A — Authorized Signatory</div>
        <div style="border-bottom: 1px solid #333; width: 260px; height: 40px; margin-bottom: 6px;"></div>
        <div style="font-size: 11px; color: #555;">Name: _________________________</div>
        <div style="font-size: 11px; color: #555; margin-top: 4px;">Title: __________________________</div>
        <div style="font-size: 11px; color: #555; margin-top: 4px;">Date: __________________________</div>
      </td>
      <td style="width: 4%; border: none;"></td>
      <td style="width: 48%; padding: 0; border: none; vertical-align: top;">
        <div style="margin-bottom: 8px; font-size: 11px; color: #888; text-transform: uppercase; letter-spacing: 0.5px;">Party B — Authorized Signatory</div>
        <div style="border-bottom: 1px solid #333; width: 260px; height: 40px; margin-bottom: 6px;"></div>
        <div style="font-size: 11px; color: #555;">Name: _________________________</div>
        <div style="font-size: 11px; color: #555; margin-top: 4px;">Title: __________________________</div>
        <div style="font-size: 11px; color: #555; margin-top: 4px;">Date: __________________________</div>
      </td>
    </tr>
  </table>
</div>`;

export const STARTER_TEMPLATES: Record<string, string> = {
  // ===== CONTRACT =====
  contract: `<div style="${SHARED_STYLES}">
  <div style="text-align: center; margin-bottom: 32px;">
    <h1 style="${HEADING_STYLE} font-size: 22px; text-align: center;">MASTER SERVICES AGREEMENT</h1>
    <p style="font-size: 12px; color: #666; margin: 8px 0 0 0;">Agreement No. [MSA-XXXX-XXXX]</p>
  </div>

  <p style="${PARA_STYLE}">
    This Master Services Agreement (the <b>"Agreement"</b>) is entered into as of <b>[Effective Date]</b> (the <b>"Effective Date"</b>), by and between:
  </p>

  <table style="${TABLE_STYLE}">
    <tr>
      <th style="${TH_STYLE} width: 30%;">Party</th>
      <th style="${TH_STYLE}">Details</th>
    </tr>
    <tr>
      <td style="${TD_STYLE}"><b>Service Provider</b> ("Provider")</td>
      <td style="${TD_STYLE}">[Company Name], a [State] [Entity Type], with offices at [Address]</td>
    </tr>
    <tr>
      <td style="${TD_STYLE}"><b>Client</b> ("Client")</td>
      <td style="${TD_STYLE}">[Client Name], a [State] [Entity Type], with offices at [Address]</td>
    </tr>
  </table>

  <p style="${PARA_STYLE}">
    Provider and Client are each referred to herein as a <b>"Party"</b> and collectively as the <b>"Parties."</b>
  </p>

  <h2 style="${SECTION_HEADING}">1. Scope of Services</h2>
  <p style="${PARA_STYLE}">
    1.1 Provider shall perform the services described in one or more Statements of Work (<b>"SOW"</b>) executed by both Parties, which shall be attached hereto and incorporated by reference.
  </p>
  <p style="${PARA_STYLE}">
    1.2 Each SOW shall specify: (a) a description of the services to be provided; (b) the deliverables; (c) the timeline and milestones; (d) the fees and payment schedule; and (e) any additional terms specific to the engagement.
  </p>

  <h2 style="${SECTION_HEADING}">2. Term and Termination</h2>
  <p style="${PARA_STYLE}">
    2.1 <b>Term.</b> This Agreement shall commence on the Effective Date and continue for an initial term of <b>[12/24/36] months</b> (the <b>"Initial Term"</b>), unless earlier terminated in accordance with this Section 2.
  </p>
  <p style="${PARA_STYLE}">
    2.2 <b>Renewal.</b> Upon expiration of the Initial Term, this Agreement shall automatically renew for successive <b>[12]-month</b> periods (each a <b>"Renewal Term"</b>), unless either Party provides written notice of non-renewal at least <b>[30/60/90] days</b> prior to the end of the then-current term.
  </p>
  <p style="${PARA_STYLE}">
    2.3 <b>Termination for Cause.</b> Either Party may terminate this Agreement upon <b>[30] days'</b> written notice if the other Party materially breaches any provision of this Agreement and fails to cure such breach within the notice period.
  </p>

  <h2 style="${SECTION_HEADING}">3. Compensation and Payment</h2>
  <p style="${PARA_STYLE}">
    3.1 Client shall pay Provider the fees set forth in the applicable SOW. Unless otherwise specified, invoices shall be issued monthly and are due within <b>[30] days</b> of receipt.
  </p>
  <p style="${PARA_STYLE}">
    3.2 Late payments shall accrue interest at a rate of <b>[1.5]% per month</b> or the maximum rate permitted by applicable law, whichever is less.
  </p>

  <h2 style="${SECTION_HEADING}">4. Confidentiality</h2>
  <p style="${PARA_STYLE}">
    4.1 Each Party agrees to hold in confidence all non-public information disclosed by the other Party (<b>"Confidential Information"</b>) and to use such information solely for the purposes of this Agreement.
  </p>
  <p style="${PARA_STYLE}">
    4.2 Confidential Information shall not include information that: (a) is or becomes publicly available through no fault of the receiving Party; (b) was known to the receiving Party prior to disclosure; (c) is independently developed; or (d) is disclosed pursuant to a court order.
  </p>

  <h2 style="${SECTION_HEADING}">5. Intellectual Property</h2>
  <p style="${PARA_STYLE}">
    5.1 All deliverables created by Provider under any SOW shall be the exclusive property of Client upon full payment, unless otherwise specified in the SOW.
  </p>
  <p style="${PARA_STYLE}">
    5.2 Provider retains all rights in pre-existing intellectual property and general knowledge, methods, and know-how developed independently of this Agreement.
  </p>

  <h2 style="${SECTION_HEADING}">6. Limitation of Liability</h2>
  <p style="${PARA_STYLE}">
    6.1 IN NO EVENT SHALL EITHER PARTY BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES ARISING FROM THIS AGREEMENT.
  </p>
  <p style="${PARA_STYLE}">
    6.2 Each Party's total aggregate liability under this Agreement shall not exceed the total fees paid or payable by Client in the <b>[12]-month</b> period preceding the claim.
  </p>

  <h2 style="${SECTION_HEADING}">7. Governing Law</h2>
  <p style="${PARA_STYLE}">
    This Agreement shall be governed by and construed in accordance with the laws of the State of <b>[State]</b>, without regard to its conflicts of law principles.
  </p>

  <h2 style="${SECTION_HEADING}">8. Entire Agreement</h2>
  <p style="${PARA_STYLE}">
    This Agreement, together with all SOWs and exhibits, constitutes the entire agreement between the Parties and supersedes all prior negotiations, representations, and agreements relating to the subject matter herein.
  </p>

  <p style="${PARA_STYLE} margin-top: 24px;">
    <b>IN WITNESS WHEREOF</b>, the Parties have executed this Agreement as of the Effective Date.
  </p>

  ${SIGNATURE_BLOCK}
</div>`,

  // ===== NDA =====
  nda: `<div style="${SHARED_STYLES}">
  <div style="text-align: center; margin-bottom: 32px;">
    <h1 style="${HEADING_STYLE} font-size: 22px; text-align: center;">NON-DISCLOSURE AGREEMENT</h1>
    <p style="font-size: 12px; color: #666; margin: 8px 0 0 0;">Mutual Confidentiality Agreement</p>
  </div>

  <p style="${PARA_STYLE}">
    This Non-Disclosure Agreement (the <b>"Agreement"</b>) is entered into as of <b>[Effective Date]</b> by and between:
  </p>

  <table style="${TABLE_STYLE}">
    <tr>
      <th style="${TH_STYLE} width: 30%;">Party</th>
      <th style="${TH_STYLE}">Details</th>
    </tr>
    <tr>
      <td style="${TD_STYLE}"><b>Disclosing Party</b></td>
      <td style="${TD_STYLE}">[Company/Individual Name], located at [Address]</td>
    </tr>
    <tr>
      <td style="${TD_STYLE}"><b>Receiving Party</b></td>
      <td style="${TD_STYLE}">[Company/Individual Name], located at [Address]</td>
    </tr>
  </table>

  <p style="${PARA_STYLE}">
    The Parties wish to explore a potential business relationship concerning <b>[Purpose/Project Description]</b> (the <b>"Purpose"</b>) and, in connection therewith, may disclose certain confidential and proprietary information. The Parties agree as follows:
  </p>

  <h2 style="${SECTION_HEADING}">1. Definition of Confidential Information</h2>
  <p style="${PARA_STYLE}">
    <b>"Confidential Information"</b> means any and all non-public information provided by either Party, whether in written, oral, electronic, or other form, including but not limited to:
  </p>
  <ul style="font-size: 12px; margin: 0 0 12px 20px; color: #333; line-height: 1.8;">
    <li>Trade secrets, business plans, and strategies</li>
    <li>Financial information, projections, and forecasts</li>
    <li>Customer and supplier lists and data</li>
    <li>Technical data, inventions, processes, and designs</li>
    <li>Software, algorithms, and source code</li>
    <li>Marketing plans, pricing, and product roadmaps</li>
  </ul>

  <h2 style="${SECTION_HEADING}">2. Obligations of Receiving Party</h2>
  <p style="${PARA_STYLE}">
    2.1 The Receiving Party shall: (a) hold all Confidential Information in strict confidence; (b) not disclose Confidential Information to any third party without prior written consent; and (c) use Confidential Information solely for the Purpose.
  </p>
  <p style="${PARA_STYLE}">
    2.2 The Receiving Party shall protect Confidential Information using the same degree of care it uses to protect its own confidential information, but in no event less than reasonable care.
  </p>

  <h2 style="${SECTION_HEADING}">3. Exclusions</h2>
  <p style="${PARA_STYLE}">
    Confidential Information does not include information that: (a) is or becomes publicly available without breach of this Agreement; (b) was already in the Receiving Party's possession; (c) is independently developed without use of Confidential Information; or (d) is rightfully received from a third party without restriction.
  </p>

  <h2 style="${SECTION_HEADING}">4. Term</h2>
  <p style="${PARA_STYLE}">
    This Agreement shall remain in effect for a period of <b>[2/3/5] years</b> from the Effective Date. The obligations of confidentiality shall survive termination for an additional period of <b>[2] years</b>.
  </p>

  <h2 style="${SECTION_HEADING}">5. Return of Materials</h2>
  <p style="${PARA_STYLE}">
    Upon termination or at the Disclosing Party's request, the Receiving Party shall promptly return or destroy all Confidential Information and any copies, extracts, or derivatives thereof, and certify in writing that it has done so.
  </p>

  <h2 style="${SECTION_HEADING}">6. Remedies</h2>
  <p style="${PARA_STYLE}">
    The Parties acknowledge that any breach of this Agreement may cause irreparable harm for which monetary damages may be inadequate. Accordingly, the Disclosing Party shall be entitled to seek injunctive relief in addition to any other remedies available at law or in equity.
  </p>

  <h2 style="${SECTION_HEADING}">7. Governing Law</h2>
  <p style="${PARA_STYLE}">
    This Agreement shall be governed by the laws of the State of <b>[State]</b>.
  </p>

  <p style="${PARA_STYLE} margin-top: 24px;">
    <b>IN WITNESS WHEREOF</b>, the Parties have executed this Agreement as of the date first written above.
  </p>

  ${SIGNATURE_BLOCK}
</div>`,

  // ===== PROPOSAL =====
  proposal: `<div style="${SHARED_STYLES}">
  <div style="text-align: center; margin-bottom: 36px; padding-bottom: 24px; border-bottom: 3px solid #6c63ff;">
    <h1 style="${HEADING_STYLE} font-size: 26px; text-align: center; color: #6c63ff; margin-bottom: 8px;">BUSINESS PROPOSAL</h1>
    <p style="font-size: 14px; color: #555; margin: 0;">Prepared for <b>[Client Name]</b></p>
    <p style="font-size: 12px; color: #888; margin: 6px 0 0 0;">[Date] · Proposal #[PROP-XXXX]</p>
  </div>

  <table style="width: 100%; border: none; border-collapse: collapse; margin-bottom: 28px;">
    <tr>
      <td style="width: 48%; padding: 0; border: none; vertical-align: top;">
        <div style="background: #f8f7ff; border-radius: 8px; padding: 16px; border: 1px solid #e8e6f5;">
          <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 1px; color: #888; margin-bottom: 8px;">Prepared By</div>
          <div style="font-size: 13px; font-weight: 600; color: #1a1a2e;">[Your Company Name]</div>
          <div style="font-size: 11px; color: #666; margin-top: 4px;">[Your Name], [Title]</div>
          <div style="font-size: 11px; color: #666;">[Email] · [Phone]</div>
          <div style="font-size: 11px; color: #666;">[Address]</div>
        </div>
      </td>
      <td style="width: 4%; border: none;"></td>
      <td style="width: 48%; padding: 0; border: none; vertical-align: top;">
        <div style="background: #f8f7ff; border-radius: 8px; padding: 16px; border: 1px solid #e8e6f5;">
          <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 1px; color: #888; margin-bottom: 8px;">Prepared For</div>
          <div style="font-size: 13px; font-weight: 600; color: #1a1a2e;">[Client Company Name]</div>
          <div style="font-size: 11px; color: #666; margin-top: 4px;">[Contact Name], [Title]</div>
          <div style="font-size: 11px; color: #666;">[Email] · [Phone]</div>
          <div style="font-size: 11px; color: #666;">[Address]</div>
        </div>
      </td>
    </tr>
  </table>

  <h2 style="${SECTION_HEADING}">Executive Summary</h2>
  <p style="${PARA_STYLE}">
    [Your Company] is pleased to present this proposal for [brief description of services/project]. We understand that [Client Name] is seeking [client's objective/need], and we are confident our team can deliver exceptional results within the proposed timeline and budget.
  </p>

  <h2 style="${SECTION_HEADING}">Project Overview</h2>
  <p style="${PARA_STYLE}">
    <b>Objective:</b> [Describe the main objective and goals of the project]
  </p>
  <p style="${PARA_STYLE}">
    <b>Approach:</b> [Outline the methodology and approach you'll use]
  </p>

  <h2 style="${SECTION_HEADING}">Scope of Work</h2>
  <table style="${TABLE_STYLE}">
    <tr>
      <th style="${TH_STYLE}">Phase</th>
      <th style="${TH_STYLE}">Deliverables</th>
      <th style="${TH_STYLE} width: 20%;">Timeline</th>
    </tr>
    <tr>
      <td style="${TD_STYLE}"><b>Phase 1</b> — Discovery & Planning</td>
      <td style="${TD_STYLE}">Requirements analysis, project plan, kick-off meeting</td>
      <td style="${TD_STYLE}">Weeks 1–2</td>
    </tr>
    <tr>
      <td style="${TD_STYLE}"><b>Phase 2</b> — Design & Development</td>
      <td style="${TD_STYLE}">Solution design, implementation, progress reviews</td>
      <td style="${TD_STYLE}">Weeks 3–8</td>
    </tr>
    <tr>
      <td style="${TD_STYLE}"><b>Phase 3</b> — Testing & Launch</td>
      <td style="${TD_STYLE}">QA testing, UAT, deployment, training</td>
      <td style="${TD_STYLE}">Weeks 9–10</td>
    </tr>
  </table>

  <h2 style="${SECTION_HEADING}">Investment</h2>
  <table style="${TABLE_STYLE}">
    <tr>
      <th style="${TH_STYLE}">Item</th>
      <th style="${TH_STYLE} text-align: right; width: 25%;">Cost</th>
    </tr>
    <tr>
      <td style="${TD_STYLE}">Phase 1 — Discovery & Planning</td>
      <td style="${TD_STYLE} text-align: right;">$[X,XXX]</td>
    </tr>
    <tr>
      <td style="${TD_STYLE}">Phase 2 — Design & Development</td>
      <td style="${TD_STYLE} text-align: right;">$[XX,XXX]</td>
    </tr>
    <tr>
      <td style="${TD_STYLE}">Phase 3 — Testing & Launch</td>
      <td style="${TD_STYLE} text-align: right;">$[X,XXX]</td>
    </tr>
    <tr>
      <td style="${TD_STYLE} font-weight: 700; background: #f0eeff;">Total Investment</td>
      <td style="${TD_STYLE} font-weight: 700; text-align: right; background: #f0eeff;">$[XX,XXX]</td>
    </tr>
  </table>

  <h2 style="${SECTION_HEADING}">Terms & Conditions</h2>
  <p style="${PARA_STYLE}">
    • Payment: 50% upon acceptance, 50% upon project completion<br>
    • This proposal is valid for <b>30 days</b> from the date above<br>
    • Additional work outside the scope will be quoted separately
  </p>

  <h2 style="${SECTION_HEADING}">Acceptance</h2>
  <p style="${PARA_STYLE}">
    By signing below, [Client Name] accepts this proposal and agrees to the terms outlined herein.
  </p>

  ${SIGNATURE_BLOCK}
</div>`,

  // ===== INVOICE =====
  invoice: `<div style="${SHARED_STYLES}">
  <table style="width: 100%; border: none; border-collapse: collapse; margin-bottom: 32px;">
    <tr>
      <td style="border: none; padding: 0; vertical-align: top;">
        <h1 style="${HEADING_STYLE} font-size: 28px; color: #6c63ff; margin: 0;">INVOICE</h1>
      </td>
      <td style="border: none; padding: 0; text-align: right; vertical-align: top;">
        <div style="font-size: 13px; font-weight: 600; color: #1a1a2e;">[Your Company Name]</div>
        <div style="font-size: 11px; color: #666;">[Street Address]</div>
        <div style="font-size: 11px; color: #666;">[City, State ZIP]</div>
        <div style="font-size: 11px; color: #666;">[Phone] · [Email]</div>
      </td>
    </tr>
  </table>

  <table style="width: 100%; border: none; border-collapse: collapse; margin-bottom: 28px;">
    <tr>
      <td style="width: 50%; border: none; padding: 0; vertical-align: top;">
        <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 1px; color: #888; margin-bottom: 6px;">Bill To</div>
        <div style="font-size: 13px; font-weight: 600; color: #1a1a2e;">[Client Company Name]</div>
        <div style="font-size: 11px; color: #666;">[Client Contact Name]</div>
        <div style="font-size: 11px; color: #666;">[Client Address]</div>
        <div style="font-size: 11px; color: #666;">[City, State ZIP]</div>
      </td>
      <td style="width: 50%; border: none; padding: 0; vertical-align: top; text-align: right;">
        <table style="border: none; border-collapse: collapse; margin-left: auto;">
          <tr><td style="border: none; padding: 3px 12px 3px 0; font-size: 11px; color: #888;">Invoice #</td><td style="border: none; padding: 3px 0; font-size: 11px; font-weight: 600; color: #1a1a2e;">[INV-XXXX]</td></tr>
          <tr><td style="border: none; padding: 3px 12px 3px 0; font-size: 11px; color: #888;">Invoice Date</td><td style="border: none; padding: 3px 0; font-size: 11px; color: #1a1a2e;">[Date]</td></tr>
          <tr><td style="border: none; padding: 3px 12px 3px 0; font-size: 11px; color: #888;">Due Date</td><td style="border: none; padding: 3px 0; font-size: 11px; font-weight: 600; color: #c0392b;">[Due Date]</td></tr>
          <tr><td style="border: none; padding: 3px 12px 3px 0; font-size: 11px; color: #888;">PO Number</td><td style="border: none; padding: 3px 0; font-size: 11px; color: #1a1a2e;">[PO-XXXX]</td></tr>
        </table>
      </td>
    </tr>
  </table>

  <table style="${TABLE_STYLE}">
    <thead>
      <tr>
        <th style="${TH_STYLE}">Description</th>
        <th style="${TH_STYLE} text-align: center; width: 10%;">Qty</th>
        <th style="${TH_STYLE} text-align: right; width: 18%;">Unit Price</th>
        <th style="${TH_STYLE} text-align: right; width: 18%;">Amount</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td style="${TD_STYLE}">[Service/Product description line 1]</td>
        <td style="${TD_STYLE} text-align: center;">1</td>
        <td style="${TD_STYLE} text-align: right;">$[X,XXX.XX]</td>
        <td style="${TD_STYLE} text-align: right;">$[X,XXX.XX]</td>
      </tr>
      <tr>
        <td style="${TD_STYLE}">[Service/Product description line 2]</td>
        <td style="${TD_STYLE} text-align: center;">1</td>
        <td style="${TD_STYLE} text-align: right;">$[X,XXX.XX]</td>
        <td style="${TD_STYLE} text-align: right;">$[X,XXX.XX]</td>
      </tr>
      <tr>
        <td style="${TD_STYLE}">[Service/Product description line 3]</td>
        <td style="${TD_STYLE} text-align: center;">1</td>
        <td style="${TD_STYLE} text-align: right;">$[X,XXX.XX]</td>
        <td style="${TD_STYLE} text-align: right;">$[X,XXX.XX]</td>
      </tr>
    </tbody>
  </table>

  <table style="border: none; border-collapse: collapse; margin-left: auto; margin-top: 4px; width: 280px;">
    <tr>
      <td style="border: none; padding: 6px 14px; font-size: 12px; color: #666;">Subtotal</td>
      <td style="border: none; padding: 6px 14px; font-size: 12px; text-align: right; color: #333;">$[XX,XXX.XX]</td>
    </tr>
    <tr>
      <td style="border: none; padding: 6px 14px; font-size: 12px; color: #666;">Tax ([X]%)</td>
      <td style="border: none; padding: 6px 14px; font-size: 12px; text-align: right; color: #333;">$[X,XXX.XX]</td>
    </tr>
    <tr>
      <td style="border: none; padding: 10px 14px; font-size: 14px; font-weight: 700; color: #1a1a2e; border-top: 2px solid #6c63ff;">Total Due</td>
      <td style="border: none; padding: 10px 14px; font-size: 14px; font-weight: 700; text-align: right; color: #6c63ff; border-top: 2px solid #6c63ff;">$[XX,XXX.XX]</td>
    </tr>
  </table>

  <div style="margin-top: 36px; padding: 16px; background: #f8f7ff; border-radius: 8px; border: 1px solid #e8e6f5;">
    <div style="font-size: 11px; font-weight: 600; color: #1a1a2e; margin-bottom: 6px;">Payment Instructions</div>
    <div style="font-size: 11px; color: #666; line-height: 1.6;">
      Bank: [Bank Name]<br>
      Account Name: [Company Name]<br>
      Account #: [XXXX-XXXX-XXXX]<br>
      Routing #: [XXX-XXX-XXX]<br>
      <br>
      Please include invoice number <b>[INV-XXXX]</b> as payment reference.
    </div>
  </div>

  <div style="margin-top: 28px; padding-top: 16px; border-top: 1px solid #e0e0e0;">
    <p style="font-size: 11px; color: #888; text-align: center;">
      Payment is due within <b>30 days</b> of the invoice date. Late payments may be subject to a 1.5% monthly interest charge.
      <br>Thank you for your business!
    </p>
  </div>
</div>`,

  // ===== LETTER =====
  letter: `<div style="${SHARED_STYLES}">
  <div style="text-align: right; margin-bottom: 32px;">
    <div style="font-size: 13px; font-weight: 600; color: #1a1a2e;">[Your Company / Name]</div>
    <div style="font-size: 11px; color: #666;">[Street Address]</div>
    <div style="font-size: 11px; color: #666;">[City, State ZIP]</div>
    <div style="font-size: 11px; color: #666;">[Phone] · [Email]</div>
  </div>

  <div style="margin-bottom: 28px;">
    <div style="font-size: 12px; color: #333; margin-bottom: 16px;">[Date]</div>
    <div style="font-size: 12px; color: #333;">
      [Recipient Name]<br>
      [Recipient Title]<br>
      [Company Name]<br>
      [Street Address]<br>
      [City, State ZIP]
    </div>
  </div>

  <p style="${PARA_STYLE}">
    <b>Re: [Subject Line / Reference]</b>
  </p>

  <p style="${PARA_STYLE}">
    Dear [Recipient Name],
  </p>

  <p style="${PARA_STYLE}">
    [Opening paragraph — state the purpose of the letter clearly and concisely. Establish the context and why you are writing.]
  </p>

  <p style="${PARA_STYLE}">
    [Body paragraph 1 — provide the main information, details, or arguments. Support your points with relevant facts or references.]
  </p>

  <p style="${PARA_STYLE}">
    [Body paragraph 2 — continue with additional details, implications, or action items. Be specific about any requests or next steps.]
  </p>

  <p style="${PARA_STYLE}">
    [Closing paragraph — summarize the key points, restate any requests, and indicate the desired response or follow-up timeline.]
  </p>

  <p style="${PARA_STYLE}">
    Thank you for your time and attention to this matter. Please do not hesitate to contact me at <b>[Phone]</b> or <b>[Email]</b> should you have any questions.
  </p>

  <div style="margin-top: 36px;">
    <p style="font-size: 12px; color: #333; margin: 0 0 4px 0;">Sincerely,</p>
    <div style="height: 48px;"></div>
    <p style="font-size: 12px; color: #333; margin: 0; font-weight: 600;">[Your Full Name]</p>
    <p style="font-size: 11px; color: #666; margin: 2px 0 0 0;">[Your Title]</p>
    <p style="font-size: 11px; color: #666; margin: 2px 0 0 0;">[Company Name]</p>
  </div>

  <div style="margin-top: 28px; font-size: 11px; color: #888;">
    <p style="margin: 0;"><b>Enclosures:</b> [List any enclosed documents]</p>
    <p style="margin: 4px 0 0 0;"><b>CC:</b> [Names of additional recipients, if any]</p>
  </div>
</div>`,

  // ===== CUSTOM (blank-ish, but with helpful structure) =====
  custom: `<div style="${SHARED_STYLES}">
  <div style="text-align: center; margin-bottom: 32px;">
    <h1 style="${HEADING_STYLE} font-size: 22px; text-align: center;">[Document Title]</h1>
    <p style="font-size: 12px; color: #666; margin: 8px 0 0 0;">[Subtitle or reference number]</p>
  </div>

  <p style="${PARA_STYLE}">
    [Begin your document content here. This starter template provides professional formatting that you can customize freely. Replace the placeholder text with your own content.]
  </p>

  <h2 style="${SECTION_HEADING}">Section 1</h2>
  <p style="${PARA_STYLE}">
    [Section content goes here. Use the formatting toolbar above the HTML editor to add bold, italic, headings, lists, tables, and more.]
  </p>

  <h2 style="${SECTION_HEADING}">Section 2</h2>
  <p style="${PARA_STYLE}">
    [Continue with additional sections as needed. You can copy the section heading style for consistent formatting throughout your document.]
  </p>

  <h2 style="${SECTION_HEADING}">Section 3</h2>
  <p style="${PARA_STYLE}">
    [Add tables, lists, or any other HTML elements to build out your document structure.]
  </p>

  ${SIGNATURE_BLOCK}
</div>`,
};

/** Fallback for any unknown category */
export const DEFAULT_STARTER = STARTER_TEMPLATES.custom;
