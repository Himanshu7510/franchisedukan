// Default settings & sample data. Everything here is editable in the admin panel.
// Sample brands / properties / reviews are marked as DEMO and can be removed in one click (Admin > Dashboard).

const settings = {
  // --- Brand & contact ---
  site_name: 'FranchiseDukan',
  site_tagline: "India's Trusted Franchise Marketplace",
  logo: '/img/logo.png',
  logo_light: '/img/logo-light.png',
  favicon: '/img/favicon.png',
  phone: '+91 7697339962',
  whatsapp_number: '917697339962',
  email: 'buildbeyondstudio@gmail.com',
  address: 'Khaspara, Baniayapar, Nawanagar, Ambikapur, Chhattisgarh 497001',
  business_hours: 'Mon – Sat, 10:00 AM – 7:00 PM',
  primary_color: '#0F2B56',
  accent_color: '#D4961A',

  // --- Social ---
  social_instagram: 'https://instagram.com/franchisee_bazaar',
  social_facebook: '',
  social_youtube: '',
  social_linkedin: '',
  social_x: '',
  social_telegram: '',

  // --- Home page content ---
  hero_badge: 'Free Brand Listing • Pay Only On Success',
  hero_title: 'Find Your Perfect <span>Franchise</span> Opportunity',
  hero_subtitle: 'Discover verified franchise brands, get business loans, lease ready shops and resell your running franchise — all in one marketplace built for Indian entrepreneurs.',
  hero_cta_primary: 'Explore Franchises',
  hero_cta_secondary: 'List Your Brand Free',
  stat_brands: '500',
  stat_cities: '100',
  stat_enquiries: '12000',
  stat_success: '92',
  pricing_brand_title: 'For Brands',
  pricing_brand_text: 'List your brand completely free. No listing fee, no monthly charges. We only charge a success fee when a franchise deal closes.',
  pricing_brand_fee: 'Success fee up to 20%',
  pricing_investor_title: 'For Investors',
  pricing_investor_text: 'Browse, compare and enquire with any brand for free. Get expert guidance, loan assistance and property support at zero cost.',
  pricing_investor_fee: '100% Free',
  cta_title: 'Ready to Grow Your Brand Across India?',
  cta_text: 'Join hundreds of brands getting qualified investor leads every day. Listing takes less than 5 minutes.',
  loan_title: 'Franchise Business Loan',
  loan_text: 'Get funding up to ₹50 Lakhs for your franchise through our partner banks and NBFCs. Quick approval, minimal paperwork.',
  commission_title: 'Earn Commission With FranchiseDukan',
  commission_text: 'Refer an investor who buys a franchise, or list a commercial property that gets leased to one of our brands — and earn a commission on every successful deal.',
  commission_investor_pct: 'Up to 5% of franchise fee',
  commission_property_pct: 'Up to 1 month rent',
  about_content: '<p>FranchiseDukan is a franchise marketplace connecting growing brands with serious investors across India. We help brands expand through verified franchise leads, and help investors find the right business with complete transparency — ratings, reviews, success rates and growth data for every brand.</p><p>Beyond listings, we offer franchise business loans, commercial property leasing support and a resale marketplace for running franchise outlets.</p>',

  offer_title: 'Buy Through FranchiseDukan & Get a Better Offer',
  offer_text: 'We negotiate with brands on your behalf — lower franchise fee, extra launch support, or flexible payment terms. Tell us the brand you like and we will try to get you a better deal than going direct.',
  earn_title: 'Everyone Can Earn With FranchiseDukan',
  earn_text: 'Investors, brand owners, property owners, brokers, distributors and resellers — there is a way for everyone to grow income on our platform.',
  master_text: 'Own the rights to an entire city, district or state. Appoint sub-franchisees under you and earn from every outlet opened in your territory.',
  distributor_text: 'Become an authorised distributor for fast-growing brands in your area. Lower investment than a franchise, steady margins on every sale.',
  find_investor_text: 'Brand owners and businesses: tell us how much you want to raise and for what. We introduce you to verified investors looking for the right brand.',
  invest_text: 'Have capital and want to invest in the right brand — as an owner-operator, a passive FOCO investor or on revenue share? Tell us your budget and we will shortlist brands for you.',

  consulting_title: 'Brand Building Consulting Services',
  consulting_text: 'Want to franchise your business? Our experts help you build a strong brand, design a profitable franchise model, prepare documents and SOPs, and find the right franchisees across India.',

  // --- SEO ---
  seo_title: 'FranchiseDukan – Franchise Opportunities in India | Buy, Sell & List Franchise',
  seo_description: 'Explore 500+ verified franchise opportunities in India. Free brand listing, franchise business loans, resale franchises and commercial property on lease. Enquire today.',
  seo_keywords: 'franchise in india, franchise opportunities, buy franchise, list franchise brand, franchise loan, resale franchise, shop on lease',
  og_image: '/img/og.jpg',
  site_url: 'https://www.franchisedukan.com',
  robots_txt: 'User-agent: *\nAllow: /\nDisallow: /admin\n',

  // --- Tracking ---
  ga4_id: '',
  gtm_id: '',
  meta_pixel_id: '',
  google_site_verification: '',
  bing_site_verification: '',
  custom_head_code: '',
  custom_body_code: '',

  // --- Notifications ---
  notify_email_enabled: '0',
  notify_emails: 'buildbeyondstudio@gmail.com',
  smtp_host: 'smtp.gmail.com',
  smtp_port: '465',
  smtp_secure: '1',
  smtp_user: '',
  smtp_pass: '',
  smtp_from: 'FranchiseDukan <no-reply@franchisedukan.com>',
  notify_whatsapp_enabled: '0',
  wa_phone_number_id: '',
  wa_access_token: '',
  wa_admin_numbers: '917697339962',
  wa_template_name: '',
  wa_template_lang: 'en',
  autoreply_email_enabled: '0',
  autoreply_whatsapp_enabled: '0',
  wa_autoreply_template: '',
  webhook_url: '',

  // --- Lead routing (division) ---
  lead_divisions: 'Chhattisgarh, Madhya Pradesh, Maharashtra, Uttar Pradesh, Delhi, Karnataka, Gujarat, Rajasthan',
  demo_ids: '{}',
};

const categories = [
  { name: 'Food & Beverage', slug: 'food-beverage', icon: 'food' },
  { name: 'Retail', slug: 'retail', icon: 'retail' },
  { name: 'Beauty & Wellness', slug: 'beauty-wellness', icon: 'beauty' },
  { name: 'Education', slug: 'education', icon: 'education' },
  { name: 'Automotive', slug: 'automotive', icon: 'auto' },
  { name: 'Health & Fitness', slug: 'health-fitness', icon: 'health' },
  { name: 'Services', slug: 'services', icon: 'services' },
  { name: 'Dairy & Bakery', slug: 'dairy-bakery', icon: 'bakery' },
];

const g = arr => arr.map(([y, v]) => `${y}:${v}`).join(',');
const brands = [
  { name: 'Chai Point Express', slug: 'chai-point-express', opportunity_types: 'Unit Franchise, Master Franchise', master_fee: 25, master_territory: 'State-wise master rights', tagline: 'Kulhad chai & snacks kiosk', category: 'food-beverage', investment_min: 3, investment_max: 6, franchise_fee: 1.5, royalty: '5% of sales', area_min: 100, area_max: 250, roi_months: 14, outlets: 86, cities: 34, established: 2018, model: 'FOFO', success_rate: 91, growth_data: g([[2020, 12], [2021, 21], [2022, 38], [2023, 55], [2024, 71], [2025, 86]]), revenue_growth: '42', featured: 1, verified: 1, trending: 1, states_served: 'Chhattisgarh, MP, Maharashtra, UP', support: 'Site selection, staff training, opening marketing, supply chain', highlights: 'Low investment|Payback in 14 months|Centralised supply|Ready marketing kit', description: '<p>A fast-growing tea kiosk brand serving fresh kulhad chai, snacks and quick bites. Ideal for first-time entrepreneurs looking for a low-investment, high-footfall business.</p>',
    reviews: [{ name: 'Rahul S.', city: 'Raipur', rating: 5, title: 'Great support from day one', comment: 'Training and opening support were excellent. Outlet broke even in 11 months.', is_franchisee: 1 }, { name: 'Neha P.', city: 'Bilaspur', rating: 4, title: 'Good margins', comment: 'Supply chain is reliable and margins are healthy. Marketing support could be faster.', is_franchisee: 1 }] },
  { name: 'Style Hub Retail', slug: 'style-hub-retail', opportunity_types: 'Unit Franchise, Distributorship', distributor_investment: 8, distributor_margin: '18–22%', tagline: 'Affordable family fashion store', category: 'retail', investment_min: 10, investment_max: 25, franchise_fee: 3, royalty: '4% of sales', area_min: 800, area_max: 1500, roi_months: 24, outlets: 42, cities: 28, established: 2016, model: 'FOFO', success_rate: 86, growth_data: g([[2020, 14], [2021, 18], [2022, 24], [2023, 31], [2024, 37], [2025, 42]]), revenue_growth: '28', featured: 1, verified: 1, states_served: 'Pan India', support: 'Inventory, store design, POS software, staff training', highlights: 'Sale-or-return inventory|Pan-India brand|Store design included', description: '<p>Value fashion retail for the whole family with sale-or-return inventory support and complete store setup.</p>',
    reviews: [{ name: 'Amit K.', city: 'Indore', rating: 4, title: 'Steady business', comment: 'Inventory support reduces risk a lot. Footfall is consistent.', is_franchisee: 1 }] },
  { name: 'Glow Beauty Salon', slug: 'glow-beauty-salon', opportunity_types: 'Unit Franchise', revenue_share: 'Brand operates salon, investor earns 60% of net profit', tagline: 'Unisex salon & skin clinic', category: 'beauty-wellness', investment_min: 4, investment_max: 9, franchise_fee: 2, royalty: '6% of sales', area_min: 400, area_max: 900, roi_months: 18, outlets: 57, cities: 22, established: 2017, model: 'FOCO + Revenue Share', success_rate: 80, growth_data: g([[2020, 10], [2021, 15], [2022, 26], [2023, 38], [2024, 48], [2025, 57]]), revenue_growth: '35', featured: 1, verified: 1, trending: 1, states_served: 'Chhattisgarh, Odisha, Jharkhand, MP', support: 'Interior, product supply, academy training, lead generation', highlights: 'Own training academy|Branded products|FOFO & FOCO options', description: '<p>A modern unisex salon chain with its own training academy and product range.</p>',
    reviews: [{ name: 'Priya M.', city: 'Ambikapur', rating: 5, title: 'Loved the training', comment: 'Their academy trained my full staff. Customers love the brand.', is_franchisee: 1 }] },
  { name: 'BrightMinds Academy', slug: 'brightminds-academy', opportunity_types: 'Unit Franchise, Master Franchise', master_fee: 15, master_territory: 'District / state master rights', tagline: 'Abacus, coding & tuition centre', category: 'education', investment_min: 2, investment_max: 5, franchise_fee: 1, royalty: '10% of fees', area_min: 300, area_max: 800, roi_months: 12, outlets: 120, cities: 60, established: 2015, model: 'FOFO', success_rate: 94, growth_data: g([[2020, 40], [2021, 52], [2022, 70], [2023, 88], [2024, 104], [2025, 120]]), revenue_growth: '31', featured: 1, verified: 1, states_served: 'Pan India', support: 'Curriculum, teacher training, software, marketing', highlights: 'Can run from home|Recession-proof|Digital curriculum', description: '<p>After-school learning centre offering abacus, coding and tuition with complete curriculum and teacher training.</p>',
    reviews: [{ name: 'Sunita R.', city: 'Bhopal', rating: 5, title: 'Best decision', comment: '70 students in the first 6 months. Curriculum is excellent.', is_franchisee: 1 }] },
  { name: 'Wash & Shine Car Spa', slug: 'wash-shine-car-spa', opportunity_types: 'Unit Franchise, Distributorship', distributor_investment: 5, distributor_margin: '25% on car-care products', tagline: 'Car wash, detailing & ceramic coating', category: 'automotive', investment_min: 8, investment_max: 15, franchise_fee: 2.5, royalty: '5% of sales', area_min: 1000, area_max: 2500, roi_months: 20, outlets: 33, cities: 19, established: 2019, model: 'FOFO + Revenue Share', success_rate: 84, growth_data: g([[2020, 5], [2021, 9], [2022, 15], [2023, 22], [2024, 28], [2025, 33]]), revenue_growth: '38', verified: 1, states_served: 'Maharashtra, Gujarat, MP, Chhattisgarh', support: 'Equipment, chemicals, training, app bookings', highlights: 'Growing car market|App-based bookings|Equipment included', description: '<p>Premium car care studio offering foam wash, interior detailing and ceramic coatings.</p>', reviews: [] },
  { name: 'FitZone Gym', slug: 'fitzone-gym', opportunity_types: 'Unit Franchise', revenue_share: 'Investor earns 12–15% of monthly revenue', tagline: 'Affordable smart gyms', category: 'health-fitness', investment_min: 25, investment_max: 60, franchise_fee: 5, royalty: '7% of revenue', area_min: 2500, area_max: 5000, roi_months: 30, outlets: 24, cities: 15, established: 2017, model: 'FOCO + Revenue Share', success_rate: 82, growth_data: g([[2020, 8], [2021, 9], [2022, 13], [2023, 17], [2024, 21], [2025, 24]]), revenue_growth: '22', verified: 1, states_served: 'Delhi NCR, UP, Rajasthan', support: 'Equipment, trainers, membership software', highlights: 'Membership software|Certified trainers|Brand-managed option', description: '<p>Smart, affordable gyms with modern equipment and certified trainers.</p>', reviews: [] },
  { name: 'Daily Fresh Bakery', slug: 'daily-fresh-bakery', opportunity_types: 'Unit Franchise, Distributorship', distributor_investment: 4, distributor_margin: '15–20%', tagline: 'Cakes, breads & cafe', category: 'dairy-bakery', investment_min: 6, investment_max: 12, franchise_fee: 2, royalty: '5% of sales', area_min: 300, area_max: 700, roi_months: 16, outlets: 64, cities: 25, established: 2014, model: 'FOFO', success_rate: 89, growth_data: g([[2020, 30], [2021, 36], [2022, 44], [2023, 52], [2024, 58], [2025, 64]]), revenue_growth: '19', verified: 1, trending: 1, states_served: 'Chhattisgarh, MP, Odisha', support: 'Daily supply from central kitchen, training, branding', highlights: 'Central kitchen supply|Festival season boost|No chef needed', description: '<p>Neighbourhood bakery & cafe brand supplied daily from a central kitchen.</p>', reviews: [] },
  { name: 'QuickFix Mobile Care', slug: 'quickfix-mobile-care', opportunity_types: 'Unit Franchise, Master Franchise', master_fee: 20, master_territory: 'State master franchise', tagline: 'Mobile repair & accessories', category: 'services', investment_min: 3, investment_max: 7, franchise_fee: 1, royalty: '₹5,000 / month', area_min: 120, area_max: 300, roi_months: 10, outlets: 95, cities: 48, established: 2016, model: 'FOFO', success_rate: 90, growth_data: g([[2020, 35], [2021, 47], [2022, 60], [2023, 74], [2024, 86], [2025, 95]]), revenue_growth: '26', verified: 1, states_served: 'Pan India', support: 'Technician training, spare parts supply, CRM', highlights: 'Small shop size|Fast payback|Spare parts at dealer rate', description: '<p>Mobile repair and accessories store with technician training and genuine spares supply.</p>', reviews: [] },
];

const properties = [
  { title: 'Ground floor shop near Bus Stand', slug: 'ground-floor-shop-ambikapur', type: 'Shop', state: 'Chhattisgarh', city: 'Ambikapur', locality: 'Bus Stand Road', area_sqft: 350, floor: 'Ground', frontage: '18 ft', rent: 18000, deposit: 100000, suitable_for: 'Food & Beverage, Mobile store, Bakery', description: 'High-footfall main road shop, suitable for QSR or retail franchise.', featured: 1, commission_pct: 50 },
  { title: 'Commercial space in Telibandha', slug: 'commercial-space-raipur-telibandha', type: 'Commercial Space', state: 'Chhattisgarh', city: 'Raipur', locality: 'Telibandha', area_sqft: 1200, floor: 'First', frontage: '30 ft', rent: 55000, deposit: 300000, suitable_for: 'Salon, Education, Clinic', description: 'Prime commercial floor with lift and parking.', featured: 1, commission_pct: 50 },
  { title: 'Food court kiosk in City Mall', slug: 'food-court-kiosk-bhopal', type: 'Kiosk', state: 'Madhya Pradesh', city: 'Bhopal', locality: 'MP Nagar', area_sqft: 120, floor: 'Second', frontage: '10 ft', rent: 25000, deposit: 150000, suitable_for: 'Chai, Ice cream, Snacks', description: 'Busy mall food court kiosk with electricity and water.', commission_pct: 50 },
];

const resales = [
  { title: 'Running bakery franchise for sale', slug: 'running-bakery-franchise-bilaspur', brand_name: 'Daily Fresh Bakery', state: 'Chhattisgarh', city: 'Bilaspur', locality: 'Link Road', asking_price: 750000, monthly_revenue: 260000, monthly_profit: 55000, running_since: 2021, area_sqft: 450, reason: 'Relocating to another city', description: 'Fully equipped outlet with trained staff and loyal customers.', featured: 1 },
  { title: 'Profitable salon outlet', slug: 'profitable-salon-outlet-indore', brand_name: 'Glow Beauty Salon', state: 'Madhya Pradesh', city: 'Indore', locality: 'Vijay Nagar', asking_price: 1100000, monthly_revenue: 380000, monthly_profit: 90000, running_since: 2020, area_sqft: 800, reason: 'Owner starting another business', description: 'Premium location, 6 trained staff, strong repeat clientele.' },
];

const testimonials = [
  { name: 'Rakesh Agrawal', role: 'Franchisee – Food & Beverage', city: 'Raipur', quote: 'FranchiseDukan helped me compare brands with real reviews and growth data. I opened my outlet in 45 days with their loan support.', rating: 5 },
  { name: 'Meena Sharma', role: 'Brand Owner', city: 'Bhopal', quote: 'We listed our brand for free and received over 300 genuine investor enquiries in three months. We pay only when a deal closes.', rating: 5 },
  { name: 'Vikas Gupta', role: 'Property Partner', city: 'Ambikapur', quote: 'I listed my shop for lease and it was taken by a franchise brand within weeks. I earned a commission too.', rating: 4 },
];

const faqs = [
  { question: 'Is listing my brand really free?', answer: 'Yes. Listing your brand on FranchiseDukan is 100% free. We only charge a success fee (up to 20%) when a franchise deal is closed through us.' },
  { question: 'Do investors pay anything?', answer: 'No. Browsing, comparing brands, enquiring and getting expert guidance is completely free for investors.' },
  { question: 'Can I get a loan to start a franchise?', answer: 'Yes. Through our banking and NBFC partners we help investors get franchise business loans, subject to eligibility and documentation.' },
  { question: 'How are brand ratings and success rates calculated?', answer: 'Ratings come from verified franchisee and investor reviews moderated by our team. Success rate reflects the share of a brand\'s outlets that are operating profitably, as reported by the brand and verified by us.' },
  { question: 'How do I earn commission?', answer: 'Register as a partner and refer an investor or list a commercial property. When the investor buys a franchise or the property is leased to a brand through us, you earn a commission.' },
  { question: 'What is the difference between FOFO, FOCO and Revenue Share models?', answer: 'FOFO: you invest and run the outlet. FOCO: you invest and the brand runs it for you. Revenue Share variants replace a fixed royalty with an agreed share of revenue — in FOCO + Revenue Share you earn a monthly share while the brand operates.' },
  { question: 'What is a Master Franchise?', answer: 'A master franchisee buys the rights for a whole city, district or state and can appoint sub-franchisees in that territory, earning a share of their fees and royalties.' },
  { question: 'Can I get a better offer than going directly to the brand?', answer: 'Often, yes. We negotiate on your behalf for a lower fee, extra launch support or flexible payment terms. Use the "Get Better Offer" button on any brand page.' },
  { question: 'Can I sell my running franchise outlet?', answer: 'Yes. Use the Resell Franchise option to list your outlet. We promote it to verified investors looking for running businesses.' },
];

const posts = [
  { title: 'How to Choose the Right Franchise in India (2026 Guide)', slug: 'how-to-choose-right-franchise-india', excerpt: 'A practical checklist to evaluate investment, ROI, brand support and growth before you sign a franchise agreement.', author: 'FranchiseDukan Team', content: '<h2>1. Start with your budget</h2><p>Decide your total investment including franchise fee, interiors, equipment, rent deposit and working capital for at least 6 months.</p><h2>2. Check the brand\'s track record</h2><p>Look at the number of outlets, years in operation, success rate and genuine reviews from existing franchisees.</p><h2>3. Understand the support</h2><p>Good brands help with site selection, training, marketing and supply chain.</p><h2>4. Talk to existing franchisees</h2><p>Nothing beats first-hand feedback on earnings and brand support.</p>' },
  { title: 'Franchise Business Loan: Eligibility, Documents & Process', slug: 'franchise-business-loan-guide', excerpt: 'Everything you need to know about funding your franchise through banks, NBFCs and government schemes.', author: 'FranchiseDukan Team', content: '<h2>Who can apply?</h2><p>Indian residents aged 21–65 with a viable franchise agreement or LOI can apply.</p><h2>Documents</h2><p>KYC, bank statements (6 months), ITR (if available), franchise LOI and project report.</p><h2>Government schemes</h2><p>Schemes such as PMEGP, Mudra and Stand-Up India may support eligible applicants.</p>' },
];

const pages = [
  { title: 'Terms & Conditions', slug: 'terms', content: '<p>By using FranchiseDukan you agree to these terms. Information about brands is provided by the brands themselves; investors should do their own due diligence before investing. FranchiseDukan charges brands a success fee only on closed deals as per a separate agreement.</p>' },
  { title: 'Privacy Policy', slug: 'privacy', content: '<p>We collect your name, phone, email and location only to connect you with brands, lenders and property owners you enquire about. We do not sell your data. You may request deletion at any time by contacting us.</p>' },
  { title: 'Refund Policy', slug: 'refund', content: '<p>Listing is free. Success fees are governed by the agreement signed with each brand.</p>' },
];

const lenders = [
  { name: 'Partner Bank Loans', rate: 'From 9.5% p.a.', max_amount: 'Up to ₹50 Lakhs', tenure: 'Up to 7 years', features: 'Secured & unsecured options|Fast processing' },
  { name: 'NBFC Quick Loans', rate: 'From 12% p.a.', max_amount: 'Up to ₹25 Lakhs', tenure: 'Up to 5 years', features: 'Minimal documents|Approval in 72 hours' },
  { name: 'Government Schemes', rate: 'Subsidised', max_amount: 'As per scheme', tenure: 'Scheme based', features: 'PMEGP / Mudra / Stand-Up India|Subsidy assistance' },
];

module.exports = { settings, categories, brands, properties, resales, testimonials, faqs, posts, pages, lenders };
