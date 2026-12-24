BEGIN;

ALTER TABLE public.government_forms
  ADD COLUMN IF NOT EXISTS is_fillable boolean NOT NULL DEFAULT false;

ALTER TABLE public.government_forms
  ALTER COLUMN is_fillable SET DEFAULT false;

UPDATE public.government_forms
SET is_fillable = false
WHERE is_fillable IS NULL;

ALTER TABLE public.government_forms
  ALTER COLUMN is_fillable SET NOT NULL;

UPDATE public.government_forms
SET
  title = 'Form 25: Application for Issuance or Renewal of Permit',
  summary = 'HTML transcription of the official Form 25 PDF for reference. This website is not a government service; use the original PDF for official submission.',
  form_code = 'Form 25',
  content_html = $form25$
<div class="form-document">
  <section class="form-page" aria-label="Page 1">
    <header class="form-header">
      <p class="form-code">FORM 25</p>
      <p><strong>REPUBLIC OF KENYA</strong></p>
      <p>THE KENYA CITIZENSHIP AND IMMIGRATION ACT, NO.12</p>
      <h1>APPLICATION FOR ISSUANCE/ OR RENEWAL OF PERMIT</h1>
    </header>

    <div class="form-top-grid">
      <p class="form-address"><strong>To: THE DIRECTOR OF IMMIGRATION SERVICES</strong><br>P O BOX 30191<br>NAIROBI<br>KENYA</p>
      <div class="form-photo-box" role="img" aria-label="Space to affix a passport photograph"><span>Affix photo</span></div>
    </div>

    <fieldset class="official-use">
      <legend>FOR OFFICIAL USE ONLY</legend>
      <div class="form-question"><label for="official-entry-class">Entry Permit Class</label><input class="govuk-input" id="official-entry-class" name="official_entry_class" type="text" aria-label="Entry Permit Class"></div>
      <div class="form-question"><span>Approved for</span><input class="govuk-input" id="approved-years" name="approved_years" type="text" aria-label="Approved years"><span>Years</span><input class="govuk-input" id="approved-months" name="approved_months" type="text" aria-label="Approved months"><span>Months</span><input class="govuk-input" id="approved-period-months" name="approved_period_months" type="text" aria-label="Additional approved months"></div>
      <div class="form-question"><label for="official-date">Date</label><input class="govuk-input" id="official-date" name="official_date" type="text" aria-label="Official date"><label for="official-signature">Signature</label><input class="govuk-input" id="official-signature" name="official_signature" type="text" aria-label="Official signature"></div>
    </fieldset>

    <h2>Personal particulars of the person for whom permit is required</h2>
    <div class="form-question"><label for="full-name">1. Full name</label><input class="govuk-input" id="full-name" name="full_name" type="text" autocomplete="name"></div>
    <div class="form-question form-question--stacked"><label for="contacts">2. Contacts</label><textarea class="govuk-textarea" id="contacts" name="contacts" rows="2" aria-label="Contacts"></textarea></div>
    <div class="form-question"><label for="birth-details">3. Place and date of birth</label><input class="govuk-input" id="birth-details" name="birth_details" type="text"></div>
    <div class="form-question"><label for="nationality">4. Nationality</label><input class="govuk-input" id="nationality" name="nationality" type="text"></div>
    <div class="form-question"><label for="passport-number">5. Passport No.</label><input class="govuk-input" id="passport-number" name="passport_number" type="text"></div>
    <div class="form-question"><label for="passport-issue">6. Date and place of issue</label><input class="govuk-input" id="passport-issue" name="passport_issue" type="text"></div>
    <div class="form-question form-question--stacked"><label for="spouse-names">7. Full names of spouses(s)</label><textarea class="govuk-textarea" id="spouse-names" name="spouse_names" rows="3" aria-label="Full names of spouses"></textarea></div>
    <div class="form-question form-question--stacked">
      <p>8. Particulars of children, full names, sex, date and place of birth:</p>
      <ol class="form-list" type="a">
        <li><input class="govuk-input" id="child-a" name="child_a" type="text" aria-label="Child a particulars"></li>
        <li><input class="govuk-input" id="child-b" name="child_b" type="text" aria-label="Child b particulars"></li>
        <li><input class="govuk-input" id="child-c" name="child_c" type="text" aria-label="Child c particulars"></li>
        <li><input class="govuk-input" id="child-d" name="child_d" type="text" aria-label="Child d particulars"></li>
        <li><input class="govuk-input" id="child-e" name="child_e" type="text" aria-label="Child e particulars"></li>
      </ol>
      <p class="form-note">(Use separate sheet where applicable)</p>
    </div>
    <p class="page-number">1</p>
  </section>

  <section class="form-page" aria-label="Page 2">
    <div class="form-question"><label for="previous-permits">9. Particulars of previous permit(s) held</label><input class="govuk-input" id="previous-permits" name="previous_permits" type="text"></div>
    <h2>10. Particulars of previous applications for permit which were declined</h2>
    <div class="form-question"><label for="declined-date">(a) Date of application</label><input class="govuk-input" id="declined-date" name="declined_date" type="text"></div>
    <div class="form-question"><label for="declined-class">(b) Class</label><input class="govuk-input" id="declined-class" name="declined_class" type="text"></div>
    <div class="form-question form-question--stacked"><label for="declined-reasons">(c) Reasons for rejection</label><textarea class="govuk-textarea" id="declined-reasons" name="declined_reasons" rows="2"></textarea></div>

    <h2>PART I</h2>
    <p>(To be completed in respect of employees by the employer)</p>
    <p>I/We (name of employer) <input class="govuk-input answer-inline" name="employer_name" type="text" aria-label="Name of employer"> of (postal address) <input class="govuk-input answer-inline" name="employer_address" type="text" aria-label="Postal address"> being engaged in (state profession or business) <input class="govuk-input answer-inline" name="employer_business" type="text" aria-label="Profession or business"> wish to employ the above named foreign national.</p>
    <div class="form-question form-question--stacked"><label for="place-employment">11. Place of employment (give full details)</label><textarea class="govuk-textarea" id="place-employment" name="place_employment" rows="2"></textarea></div>
    <div class="form-question"><label for="job-title">12. Job title</label><input class="govuk-input" id="job-title" name="job_title" type="text"></div>
    <div class="form-question form-question--stacked"><label for="job-description">13. Job description</label><textarea class="govuk-textarea" id="job-description" name="job_description" rows="2"></textarea></div>
    <h2>14. Employees qualifications (give full details and attach certificates and testimonials)</h2>
    <div class="form-question"><label for="qualification-a">(a)</label><input class="govuk-input" id="qualification-a" name="qualification_a" type="text"></div>
    <div class="form-question"><label for="qualification-technical">(b) Technical or professional</label><input class="govuk-input" id="qualification-technical" name="qualification_technical" type="text"></div>
    <p>(c) Previous experience (in full and attach evidence)</p>
    <p>Name of employer, Nature of employment, Period so employed</p>
    <ol class="form-list" type="a">
      <li><input class="govuk-input" name="employment_a" type="text" aria-label="Employment history a"></li>
      <li><input class="govuk-input" name="employment_b" type="text" aria-label="Employment history b"></li>
      <li><input class="govuk-input" name="employment_c" type="text" aria-label="Employment history c"></li>
      <li><input class="govuk-input" name="employment_d" type="text" aria-label="Employment history d"></li>
      <li><input class="govuk-input" name="employment_e" type="text" aria-label="Employment history e"></li>
      <li><input class="govuk-input" name="employment_f" type="text" aria-label="Employment history f"></li>
    </ol>
    <p class="form-note">(If more space required give details in separate sheet)</p>
    <div class="form-question"><label for="period-employment">15. Period of employment offered</label><input class="govuk-input" id="period-employment" name="period_employment" type="text"></div>
    <p class="page-number">2</p>
  </section>

  <section class="form-page" aria-label="Page 3">
    <div class="form-question"><label for="annual-salary">16. Annual salary offered</label><input class="govuk-input" id="annual-salary" name="annual_salary" type="text"></div>
    <div class="form-question form-question--stacked"><label for="other-benefits">17. Other benefits offered</label><textarea class="govuk-textarea" id="other-benefits" name="other_benefits" rows="2"></textarea></div>
    <h2>18. Local skills and training</h2>
    <div class="form-question form-question--stacked"><label for="local-skills-steps">(a) What steps have you taken to confirm that the skills/qualifications sought are not available locally (give full details and evidence)</label><textarea class="govuk-textarea" id="local-skills-steps" name="local_skills_steps" rows="3"></textarea></div>
    <p>(b) If you have a Kenyan citizen who you are training for this post, please indicate the following (Attach employment contract):</p>
    <div class="form-question"><label for="trainee-name">(i) Name and contact (Address and mobile phone)</label><input class="govuk-input" id="trainee-name" name="trainee_name_contact" type="text"></div>
    <div class="form-question"><label for="trainee-id">(ii) ID Card number</label><input class="govuk-input" id="trainee-id" name="trainee_id" type="text"></div>
    <div class="form-question"><label for="training-start">(iii) Date training began</label><input class="govuk-input" id="training-start" name="training_start" type="text"></div>
    <div class="form-question"><label for="training-end">(iv) Date training will end</label><input class="govuk-input" id="training-end" name="training_end" type="text"></div>
    <div class="form-question"><label for="trainee-qualifications">(v) Qualifications of understudy</label><input class="govuk-input" id="trainee-qualifications" name="trainee_qualifications" type="text"></div>
    <p>(c)(i) If you do not have a Kenya citizen who you are training for this post, give Reasons:</p>
    <div class="answer-lines" aria-hidden="true"><span class="answer-line"></span><span class="answer-line"></span><span class="answer-line"></span></div>
    <p>(ii) State the steps you are going to take during validity of the permit to engage a Kenya trainee:</p>
    <div class="answer-lines" aria-hidden="true"><span class="answer-line"></span><span class="answer-line"></span><span class="answer-line"></span></div>
    <div class="form-question form-question--stacked"><label for="training-citizens">19. If this application is approved will the proposed employee be instrumental in training Kenya citizens, if so, give details.</label><textarea class="govuk-textarea" id="training-citizens" name="training_citizens" rows="3"></textarea></div>
    <h2>DECLARATION</h2>
    <p>I declare that the foregoing particulars are correct in every detail.</p>
    <div class="form-question"><label for="employee-signature">Signature</label><input class="govuk-input" id="employee-signature" name="employee_signature" type="text"><label for="employee-date">Date</label><input class="govuk-input" id="employee-date" name="employee_date" type="text"></div>
    <div class="form-question"><label for="employee-designation">Designation</label><input class="govuk-input" id="employee-designation" name="employee_designation" type="text"></div>
    <h2>EXPLANATORY NOTES</h2>
    <p>It is the Government policy that the economy of Kenya should be manned by trained and competent citizens. Permits are issued to foreign nationals with skills not available at present on the Kenya Labour Market, only on the understanding that effective training programmes are undertaken to produce trained citizens within a specified period.</p>
    <p class="page-number">3</p>
  </section>

  <section class="form-page" aria-label="Page 4">
    <h2>PART II</h2>
    <p>(To be completed in respect of investors, consultants and self employed applicants.)</p>
    <div class="form-question"><span>I apply for a permit under Class</span><input class="govuk-input" name="part_two_class" type="text" aria-label="Permit class"></div>
    <div class="form-question form-question--stacked"><label for="proposed-business">20. Proposed place of business</label><textarea class="govuk-textarea" id="proposed-business" name="proposed_business" rows="3"></textarea></div>
    <div class="form-question form-question--stacked"><label for="business-details">21. Details of consultancy, profession, trade, business or manufacture in which you wish to engage</label><textarea class="govuk-textarea" id="business-details" name="business_details" rows="3"></textarea></div>
    <h2>22. Qualifications to support application</h2>
    <div class="form-question"><label for="available-capital">(a) Available capital</label><input class="govuk-input" id="available-capital" name="available_capital" type="text"></div>
    <div class="form-question form-question--stacked"><label for="investor-academic">(b) Academic qualifications and experience (Attach CV)</label><textarea class="govuk-textarea" id="investor-academic" name="investor_academic" rows="2"></textarea></div>
    <div class="form-question form-question--stacked"><label for="investor-technical">(c) Technical qualifications and experience (Attach CV)</label><textarea class="govuk-textarea" id="investor-technical" name="investor_technical" rows="2"></textarea></div>
    <div class="form-question form-question--stacked"><label for="capital-income-details">23. Details of capital and income available, sources of income and present locality of capital</label><textarea class="govuk-textarea" id="capital-income-details" name="capital_income_details" rows="3"></textarea></div>
    <div class="form-question form-question--stacked"><label for="licence-details">24. Details of any license and/or registration required to qualify for the class of permit for which you have applied and proof that you have obtained or will be able to obtain such license and/or registration</label><textarea class="govuk-textarea" id="licence-details" name="licence_details" rows="3"></textarea></div>
    <p>I declare that the fore going particulars are true and within my knowledge.</p>
    <div class="form-question"><label for="investor-signature">Signature</label><input class="govuk-input" id="investor-signature" name="investor_signature" type="text"><label for="investor-date">Date</label><input class="govuk-input" id="investor-date" name="investor_date" type="text"></div>
    <p class="page-number">4</p>
  </section>

  <section class="form-page" aria-label="Page 5">
    <h2>PART III</h2>
    <p>(To be completed in respect of Class K)</p>
    <div class="form-question"><span>I apply for permit under class</span><input class="govuk-input" name="part_three_class" type="text" aria-label="Permit class"></div>
    <div class="form-question form-question--stacked"><label for="proposed-residence">25. Proposed place of residence (give details of physical address)</label><textarea class="govuk-textarea" id="proposed-residence" name="proposed_residence" rows="3"></textarea></div>
    <div class="form-question form-question--stacked"><label for="assured-income">26. Details of assured income (attach evidence)</label><textarea class="govuk-textarea" id="assured-income" name="assured_income" rows="2"></textarea></div>
    <div class="form-question form-question--stacked"><label for="income-sources">27. Details of income available and sources</label><textarea class="govuk-textarea" id="income-sources" name="income_sources" rows="3"></textarea></div>
    <p>I <input class="govuk-input answer-inline" name="class_k_name" type="text" aria-label="Applicant name"> undertake, if I am issued with a permit, not to engage in any kind of employment whether paid or unpaid without the prior written authority of the Director.</p>
    <div class="form-question"><label for="class-k-signature">Signature</label><input class="govuk-input" id="class-k-signature" name="class_k_signature" type="text"><label for="class-k-date">Date</label><input class="govuk-input" id="class-k-date" name="class_k_date" type="text"></div>
    <p class="page-number">5</p>
  </section>

  <section class="form-page" aria-label="Page 6">
    <h2>The following are the classes of Permits that are issued:-</h2>
    <ul class="form-list">
      <li><strong>A</strong> Issued to persons who intend to engage in prospecting for minerals or mining.</li>
      <li><strong>B</strong> Entry permit issued to persons wishing to invest in Agriculture and Animal husbandry.</li>
      <li><strong>C</strong> Entry permit issued to persons wishing to practice certain prescribed professions.</li>
      <li><strong>D</strong> Is issued to a person who is offered specific employment by specific employer who is qualified to undertake that employment.</li>
      <li><strong>F</strong> Entry permit issued to investors in the manufacturing sector.</li>
      <li><strong>I</strong> Entry permit issued to a member of a missionary society approved by the Government of Kenya and whose presence is beneficial to the country.</li>
      <li><strong>G</strong> Entry permit issued to investors in trade or business (other than a prescribed profession).</li>
      <li><strong>K</strong> Entry permit issued to a person who has an assured income derived from sources outside and undertakes not to accept paid employment of any kind.</li>
      <li><strong>M</strong> Entry permit issued to Conventional refugees.</li>
    </ul>
    <p class="page-number">6</p>
  </section>
</div>
$form25$,
  source_pdf_url = 'https://pbora.go.ke/sites/default/files/2025-09/Form%2025%20-%20Application%20for%20Entry%20Permit.pdf',
  source_url = NULL,
  official_links = jsonb_build_array(
    jsonb_build_object(
      'label', 'Download official Form 25 PDF',
      'url', 'https://pbora.go.ke/sites/default/files/2025-09/Form%2025%20-%20Application%20for%20Entry%20Permit.pdf'
    )
  ),
  is_fillable = false,
  updated_at = now()
WHERE department_slug = 'director-of-immigration-services'
  AND slug = 'form-25-application-for-entry-permit';

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.government_forms
    WHERE department_slug = 'director-of-immigration-services'
      AND slug = 'form-25-application-for-entry-permit'
  ) THEN
    RAISE EXCEPTION 'Form 25 was not found. Run the earlier government-forms SQL first.';
  END IF;
END;
$migration$;

COMMIT;
