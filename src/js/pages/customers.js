import { supabase } from '../supabase.js';
import { renderSidebar, bindSidebar } from '../components/sidebar.js';
import { openModal } from '../components/modal.js';

const app = document.querySelector('#app');

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[c]);

const peso = value => new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP'
}).format(Number(value || 0));

let customers = [];
let editingId = null;

export async function renderCustomers(profile, navigate) {
  editingId = null;

  app.innerHTML = `
    ${renderSidebar(profile, 'customers')}

    <main class="main-content">
      <div class="topbar">
        <div>
          <button class="mobile-menu-btn" id="menuBtn">
            <i class="bi bi-list"></i>
          </button>
          <h1 class="page-title">Customers Management</h1>
          <p class="page-subtitle">Manage customer information and purchase history.</p>
        </div>
      </div>

      <div id="customerMessage"></div>

      <div class="row g-3 mb-4">
        <div class="col-12 col-md-4">
          <div class="stat-card">
            <span class="stat-label">Total Customers</span>
            <div class="stat-value" id="totalCustomers">0</div>
            <small class="text-muted">Registered customers</small>
          </div>
        </div>
        <div class="col-12 col-md-4">
          <div class="stat-card">
            <span class="stat-label">Customers With Orders</span>
            <div class="stat-value" id="customersWithOrders">0</div>
            <small class="text-muted">Customers who have purchased</small>
          </div>
        </div>
        <div class="col-12 col-md-4">
          <div class="stat-card">
            <span class="stat-label">New This Month</span>
            <div class="stat-value" id="newCustomers">0</div>
            <small class="text-muted">Recently registered</small>
          </div>
        </div>
      </div>

      <div class="content-card mb-4">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <h5 class="card-heading mb-1">Customer Directory</h5>
            <small class="text-muted">View and manage your clinic customers.</small>
          </div>
          <button class="btn btn-primary" id="addCustomerBtn">
            <i class="bi bi-person-plus"></i> Add Customer
          </button>
        </div>
      </div>

      <div id="customerFormArea"></div>
      <div id="customerDetailsArea"></div>

      <div class="content-card">
        <div class="row g-2 mb-3">
          <div class="col-12 col-md-8">
            <input
              id="customerSearch"
              class="form-control"
              placeholder="Search name, phone, or email..."
            >
          </div>
          <div class="col-12 col-md-4">
            <button class="btn btn-outline-secondary w-100" id="refreshCustomers">
              <i class="bi bi-arrow-clockwise"></i> Refresh
            </button>
          </div>
        </div>

        <div class="table-responsive">
          <table class="table align-middle" style="table-layout:fixed;width:100%;">
            <thead>
              <tr>
                <th style="width:25%;">Customer</th>
                <th style="width:17%;">Phone</th>
                <th style="width:23%;">Email</th>
                <th style="width:20%;">Registered</th>
                <th style="width:15%;">Actions</th>
              </tr>
            </thead>
            <tbody id="customersTable">
              <tr>
                <td colspan="5" class="text-center py-4">Loading customers...</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="small text-muted" id="customerCount"></div>
      </div>
    </main>
  `;

  bindSidebar(page => navigate(page));

  document.querySelector('#addCustomerBtn').addEventListener('click', () => {
    showCustomerForm();
  });

  document.querySelector('#customerSearch').addEventListener('input', renderTable);
  document.querySelector('#refreshCustomers').addEventListener('click', loadCustomers);

  await loadCustomers();
}

async function loadCustomers() {
  showMessage('', '');

  const tbody = document.querySelector('#customersTable');
  tbody.innerHTML = `
    <tr><td colspan="5" class="text-center py-4">Loading customers...</td></tr>
  `;

  const { data, error } = await supabase
    .from('customers')
    .select('id,full_name,phone,email,address,age,occupation,senior_pwd_id,created_at')
    .order('created_at', { ascending: false });

  if (error) {
    showMessage(error.message, 'danger');
    tbody.innerHTML = `
      <tr><td colspan="5" class="text-center text-danger py-4">
        Unable to load customers.
      </td></tr>
    `;
    return;
  }

  customers = data || [];
  updateStats();
  renderTable();
}

function updateStats() {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const newThisMonth = customers.filter(customer =>
    customer.created_at && new Date(customer.created_at) >= monthStart
  ).length;

  document.querySelector('#totalCustomers').textContent = customers.length;
  document.querySelector('#newCustomers').textContent = newThisMonth;

  supabase
    .from('orders')
    .select('customer_id')
    .then(({ data, error }) => {
      if (error) {
        document.querySelector('#customersWithOrders').textContent = '—';
        return;
      }

      const ids = new Set((data || []).map(order => order.customer_id));
      document.querySelector('#customersWithOrders').textContent =
        customers.filter(customer => ids.has(customer.id)).length;
    });
}

function renderTable() {
  const search = document.querySelector('#customerSearch').value
    .trim()
    .toLowerCase();

  const filtered = customers.filter(customer => {
    return [
      customer.full_name,
      customer.phone,
      customer.email
    ].some(value => String(value || '').toLowerCase().includes(search));
  });

  const tbody = document.querySelector('#customersTable');

  document.querySelector('#customerCount').textContent =
    `Showing ${filtered.length} of ${customers.length} customers`;

  if (!filtered.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="text-center py-5">
          <div class="empty-state">
            <i class="bi bi-people"></i>
            <p>${customers.length ? 'No matching customers found.' : 'No customers registered yet.'}</p>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map(customer => `
    <tr>
      <td>
        <div class="d-flex align-items-center gap-2">
          <div class="rounded-circle bg-primary-subtle text-primary d-flex align-items-center justify-content-center"
               style="width:38px;height:38px;flex-shrink:0;">
            <i class="bi bi-person"></i>
          </div>
          <button type="button" class="btn btn-link p-0 text-decoration-none fw-bold patient-name-link" data-id="${customer.id}">${esc(customer.full_name)}</button>
        </div>
      </td>
      <td>${esc(customer.phone || '—')}</td>
      <td style="overflow-wrap:anywhere;white-space:normal;">${esc(customer.email || '—')}</td>
      <td style="white-space:normal;">${customer.created_at ? new Date(customer.created_at).toLocaleDateString('en-PH') : '—'}</td>
      <td>
        <div class="d-flex gap-1">
          <button class="btn btn-sm btn-outline-primary view-customer"
            data-id="${customer.id}" title="View details">
            <i class="bi bi-eye"></i>
          </button>
          <button class="btn btn-sm btn-outline-secondary edit-customer"
            data-id="${customer.id}" title="Edit customer">
            <i class="bi bi-pencil"></i>
          </button>
        </div>
      </td>
    </tr>
  `).join('');

  document.querySelectorAll('.view-customer').forEach(button => {
    button.addEventListener('click', () => {
      const customer = customers.find(c => c.id === Number(button.dataset.id));
      if (customer) viewCustomer(customer);
    });
  });

  document.querySelectorAll('.patient-name-link').forEach(button => {
    button.addEventListener('click', () => {
      const customer = customers.find(c => c.id === Number(button.dataset.id));
      if (customer) viewCustomer(customer);
    });
  });

  document.querySelectorAll('.edit-customer').forEach(button => {
    button.addEventListener('click', () => {
      const customer = customers.find(c => c.id === Number(button.dataset.id));
      if (customer) showCustomerForm(customer);
    });
  });
}

function showCustomerForm(customer = null) {
  editingId = customer?.id ?? null;

  document.querySelector('#customerDetailsArea').innerHTML = '';

  document.querySelector('#customerFormArea').innerHTML = `
    <div class="content-card mb-4">
      <div class="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h5 class="card-heading mb-1">
            ${customer ? 'Edit Customer' : 'Register New Customer'}
          </h5>
          <small class="text-muted">Fields marked with * are required.</small>
        </div>
        <button class="btn-close" id="closeCustomerForm" type="button"></button>
      </div>

      <form id="customerForm">
        <div class="row g-3">
          <div class="col-12 col-md-6">
            <label class="form-label">Full Name *</label>
            <input class="form-control" name="full_name" required maxlength="150"
              value="${esc(customer?.full_name || '')}"
              placeholder="Enter customer's full name">
          </div>

          <div class="col-12 col-md-6">
            <label class="form-label">Phone Number</label>
            <input class="form-control" name="phone" type="tel" maxlength="30"
              value="${esc(customer?.phone || '')}"
              placeholder="Enter phone number">
          </div>

          <div class="col-12 col-md-6">
            <label class="form-label">Email Address</label>
            <input class="form-control" name="email" type="email" maxlength="254"
              value="${esc(customer?.email || '')}"
              placeholder="Enter email address">
          </div>

          <div class="col-12 col-md-6">
            <label class="form-label">Address</label>
            <input class="form-control" name="address" maxlength="250"
              value="${esc(customer?.address || '')}"
              placeholder="Enter complete address">
          </div>
          <div class="col-12 col-md-4">
            <label class="form-label">Age</label>
            <input class="form-control" name="age" type="number" min="0" max="130"
              value="${esc(customer?.age ?? '')}" placeholder="Enter age">
          </div>
          <div class="col-12 col-md-4">
            <label class="form-label">Occupation</label>
            <input class="form-control" name="occupation" maxlength="150"
              value="${esc(customer?.occupation || '')}" placeholder="Enter occupation">
          </div>
          <div class="col-12 col-md-4">
            <label class="form-label">Senior / PWD ID</label>
            <input class="form-control" name="senior_pwd_id" maxlength="100"
              value="${esc(customer?.senior_pwd_id || '')}" placeholder="Enter ID number">
          </div>
        </div>

        <div class="d-flex flex-wrap gap-2 mt-4">
          <button class="btn btn-primary" type="submit" id="saveCustomerBtn">
            <i class="bi bi-check-lg"></i>
            ${customer ? 'Save Changes' : 'Register Customer'}
          </button>
          <button class="btn btn-outline-secondary" type="button" id="cancelCustomerForm">
            Cancel
          </button>
        </div>
      </form>
    </div>
  `;

  document.querySelector('#closeCustomerForm').addEventListener('click', closeCustomerForm);
  document.querySelector('#cancelCustomerForm').addEventListener('click', closeCustomerForm);
  document.querySelector('#customerForm').addEventListener('submit', saveCustomer);

  document.querySelector('#customerFormArea').scrollIntoView({
    behavior: 'smooth',
    block: 'start'
  });
}

async function saveCustomer(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const button = document.querySelector('#saveCustomerBtn');
  const values = Object.fromEntries(new FormData(form).entries());

  values.full_name = values.full_name.trim();
  values.phone = values.phone.trim() || null;
  values.email = values.email.trim() || null;
  values.address = values.address.trim() || null;
  values.age = values.age ? Number(values.age) : null;
  values.occupation = values.occupation.trim() || null;
  values.senior_pwd_id = values.senior_pwd_id.trim() || null;

  if (!values.full_name) {
    showMessage('Customer name is required.', 'danger');
    return;
  }

  button.disabled = true;
  button.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Saving...';

  let result;

  if (editingId) {
    result = await supabase
      .from('customers')
      .update(values)
      .eq('id', editingId);
  } else {
    result = await supabase
      .from('customers')
      .insert(values);
  }

  if (result.error) {
    showMessage(result.error.message, 'danger');
    button.disabled = false;
    button.innerHTML = editingId ? 'Save Changes' : 'Register Customer';
    return;
  }

  closeCustomerForm();
  showMessage(
    editingId ? 'Customer information updated successfully.' : 'Customer registered successfully.',
    'success'
  );

  editingId = null;
  await loadCustomers();
}

function closeCustomerForm() {
  editingId = null;
  document.querySelector('#customerFormArea').innerHTML = '';
}

async function viewCustomer(customer) {
  closeCustomerForm();

  const area = document.querySelector('#customerDetailsArea');

  area.innerHTML = `
    <div class="content-card mb-4">
      <div class="text-center py-4">
        <div class="rounded-circle bg-primary-subtle text-primary d-inline-flex align-items-center justify-content-center"
             style="width:64px;height:64px;font-size:26px;">
          <i class="bi bi-person"></i>
        </div>
        <h4 class="mt-3 mb-1">${esc(customer.full_name)}</h4>
        <p class="text-muted mb-0">Customer #${customer.id}</p>
      </div>

      <div class="border-top pt-4">
        <h5 class="card-heading mb-3">Patient Information</h5>
        <div class="row g-3">

          <div class="col-12 col-md-6 col-lg-4">
            <div class="border rounded-3 p-3 h-100">
              <small class="text-muted d-block mb-1">Phone Number</small>
              <strong>${esc(customer.phone || 'Not provided')}</strong>
            </div>
          </div>

          <div class="col-12 col-md-6 col-lg-4">
            <div class="border rounded-3 p-3 h-100">
              <small class="text-muted d-block mb-1">Email Address</small>
              <strong style="overflow-wrap:anywhere;">${esc(customer.email || 'Not provided')}</strong>
            </div>
          </div>

          <div class="col-12 col-md-6 col-lg-4">
            <div class="border rounded-3 p-3 h-100">
              <small class="text-muted d-block mb-1">Registered Date</small>
              <strong>${customer.created_at ? new Date(customer.created_at).toLocaleDateString('en-PH') : '—'}</strong>
            </div>
          </div>

          <div class="col-12 col-md-6 col-lg-4">
            <div class="border rounded-3 p-3 h-100">
              <small class="text-muted d-block mb-1">Address</small>
              <strong>${esc(customer.address || 'Not provided')}</strong>
            </div>
          </div>

          <div class="col-12 col-md-6 col-lg-4">
            <div class="border rounded-3 p-3 h-100">
              <small class="text-muted d-block mb-1">Age</small>
              <strong>${esc(customer.age ?? 'Not provided')}</strong>
            </div>
          </div>

          <div class="col-12 col-md-6 col-lg-4">
            <div class="border rounded-3 p-3 h-100">
              <small class="text-muted d-block mb-1">Occupation</small>
              <strong>${esc(customer.occupation || 'Not provided')}</strong>
            </div>
          </div>

          <div class="col-12 col-md-6 col-lg-4">
            <div class="border rounded-3 p-3 h-100">
              <small class="text-muted d-block mb-1">Senior / PWD ID</small>
              <strong>${esc(customer.senior_pwd_id || 'Not provided')}</strong>
            </div>
          </div>

        </div>
      </div>

      <hr>
      <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
        <h5 class="card-heading mb-0">Order History</h5>
        <button class="btn btn-sm btn-outline-secondary" id="closeCustomerDetails">
          <i class="bi bi-x-lg"></i> Close
        </button>
      </div>

      <div id="customerOrders" class="mt-3">
        <div class="text-center text-muted py-3">
          <span class="spinner-border spinner-border-sm me-2"></span>
          Loading order history...
        </div>
      </div>

      <hr class="my-4">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div>
          <h5 class="card-heading mb-1">Patient Examination Records</h5>
          <small class="text-muted">Examination history and prescription details.</small>
        </div>
        <button class="btn btn-primary btn-sm" id="addPatientRecord">
          <i class="bi bi-plus-lg"></i> Add Examination
        </button>
      </div>
      <div id="patientRecordForm" class="mt-3"></div>
      <div id="patientRecordsList" class="mt-3">
        <div class="text-center text-muted py-3">
          <span class="spinner-border spinner-border-sm me-2"></span>
          Loading patient records...
        </div>
      </div>
    </div>
  `;

  document.querySelector('#closeCustomerDetails').addEventListener('click', () => {
    area.innerHTML = '';
  });

  area.scrollIntoView({ behavior: 'smooth', block: 'start' });

  document.querySelector('#addPatientRecord').addEventListener('click', () => {
    showPatientRecordForm(customer);
  });

  loadPatientRecords(customer);

  const { data: orders, error } = await supabase
    .from('orders')
    .select('id,order_number,status,subtotal,discount,total,created_at')
    .eq('customer_id', customer.id)
    .order('created_at', { ascending: false });

  const ordersArea = document.querySelector('#customerOrders');

  if (!ordersArea) return;

  if (error) {
    ordersArea.innerHTML = `
      <div class="alert alert-danger mb-0">
        Unable to load order history: ${esc(error.message)}
      </div>
    `;
    return;
  }

  if (!orders?.length) {
    ordersArea.innerHTML = `
      <div class="empty-state py-4">
        <i class="bi bi-receipt"></i>
        <p>No orders recorded for this customer yet.</p>
      </div>
    `;
    return;
  }

  ordersArea.innerHTML = `
    <div class="table-responsive">
      <table class="table align-middle">
        <thead>
          <tr>
            <th>Order No.</th>
            <th>Date</th>
            <th>Status</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          ${orders.map(order => `
            <tr>
              <td><strong>${esc(order.order_number || '#' + order.id)}</strong></td>
              <td>${order.created_at ? new Date(order.created_at).toLocaleDateString('en-PH') : '—'}</td>
              <td><span class="badge ${{pending: 'bg-secondary-subtle text-secondary', processing: 'bg-warning-subtle text-warning-emphasis', ready: 'bg-primary-subtle text-primary', completed: 'bg-success-subtle text-success', cancelled: 'bg-secondary-subtle text-secondary'}[String(order.status || 'pending').toLowerCase()] || 'bg-secondary-subtle text-secondary'}">${esc(order.status || 'Pending')}</span></td>
              <td>${peso(order.total)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
    <div class="text-end fw-semibold">
      ${orders.length} order${orders.length === 1 ? '' : 's'} found
    </div>
  `;
}


function recordField(label, name, type = 'number', step = '0.25') {
  const stepAttr = type === 'number' ? ` step="${step}"` : '';
  return `
    <div class="col-12 col-md-3">
      <label class="form-label">${label}</label>
      <input class="form-control" name="${name}" type="${type}"${stepAttr}>
    </div>
  `;
}

function showPatientRecordForm(customer, record = null) {
  const area = document.querySelector('#patientRecordForm');
  const eyeConditionOptions = [
    'Normal',
    'Myopia (Nearsightedness)',
    'Hyperopia (Farsightedness)',
    'Astigmatism',
    'Presbyopia',
    'Cataracts',
    'Glaucoma',
    'Macular Degeneration',
    'Retinal Detachment',
    'Amblyopia (Lazy Eye)',
    'Conjunctivitis',
    'Dry Eye Syndrome',
    'Other'
  ];

  area.innerHTML = `
    <div class="border rounded-3 p-3">
      <div class="d-flex justify-content-between align-items-center mb-3">
        <h6 class="mb-0">${record ? "Edit Examination Slip" : "New Examination Slip"}</h6>
        <button type="button" class="btn-close" id="closePatientRecordForm"></button>
      </div>

      <form id="patientRecordFormElement">
        <div class="row g-3">
          <div class="col-12 col-md-4">
            <label class="form-label">Date Examined</label>
            <input class="form-control" name="exam_date" type="date"
              value="${new Date().toISOString().slice(0, 10)}" required>
          </div>

          <div class="col-12">
            <h6 class="text-primary border-bottom pb-2">Eye Conditions</h6>
            <small class="text-muted d-block mb-2">Select all conditions that apply. Select Normal only when no other listed condition applies.</small>
            <div class="row g-2">
              ${eyeConditionOptions.map((condition, index) => `
                <div class="col-12 col-sm-6 col-lg-4">
                  <label class="form-check">
                    <input class="form-check-input eye-condition-option"
                      type="checkbox" name="eye_conditions" value="${condition}">
                    <span class="form-check-label">${condition}</span>
                  </label>
                </div>
              `).join('')}
            </div>
          </div>
          <div class="col-12 col-md-6">
            <label class="form-label">Other Eye Condition</label>
            <input class="form-control" name="other_eye_condition"
              placeholder="Specify other eye condition">
          </div>
          <div class="col-12">
            <label class="form-label">Examination Findings / Notes</label>
            <textarea class="form-control" name="examination_findings" rows="3"
              placeholder="Enter examination findings and observations..."></textarea>
          </div>

          <div class="col-12">
            <h6 class="text-primary border-bottom pb-2">Prescription / Eye Examination</h6>
          </div>
          ${recordField('RX Distance OD', 'rx_distance_od')}
          ${recordField('RX Distance OS', 'rx_distance_os')}
          ${recordField('Visual Acuity Distance OD', 'visual_acuity_distance_od', 'text')}
          ${recordField('Visual Acuity Distance OS', 'visual_acuity_distance_os', 'text')}
          ${recordField('RX Near OD', 'rx_near_od')}
          ${recordField('RX Near OS', 'rx_near_os')}
          ${recordField('Visual Acuity Near OD', 'visual_acuity_near_od', 'text')}
          ${recordField('Visual Acuity Near OS', 'visual_acuity_near_os', 'text')}
          ${recordField('Final RX OD', 'final_rx_od')}
          ${recordField('Final RX OS', 'final_rx_os')}
          ${recordField('Pupil Distance (PD)', 'pupil_distance')}

          <div class="col-12">
            <h6 class="text-primary border-bottom pb-2">Lens and Frame</h6>
          </div>
          <div class="col-12 col-md-6">
            <label class="form-label">Lens Name</label>
            <input class="form-control" name="lens_name">
          </div>
          ${recordField('Lens Price', 'lens_price', 'number', '0.01')}
          <div class="col-12 col-md-6">
            <label class="form-label">Frame Name</label>
            <input class="form-control" name="frame_name">
          </div>
          ${recordField('Frame Price', 'frame_price', 'number', '0.01')}

          <div class="col-12">
            <h6 class="text-primary border-bottom pb-2">Contact Lenses</h6>
          </div>
          <div class="col-12 col-md-6">
            <label class="form-label">Contact RX Distance</label>
            <input class="form-control" name="contact_rx_distance">
          </div>
          <div class="col-12 col-md-6">
            <label class="form-label">Contact OD</label>
            <input class="form-control" name="contact_od">
          </div>
          <div class="col-12 col-md-6">
            <label class="form-label">Contact OS</label>
            <input class="form-control" name="contact_os">
          </div>
          <div class="col-12 col-md-6">
            <label class="form-label">Contact Color</label>
            <input class="form-control" name="contact_color">
          </div>
          <div class="col-12 col-md-6">
            <label class="form-label">Contact Brand</label>
            <input class="form-control" name="contact_brand">
          </div>
          ${recordField('Contact Price', 'contact_price', 'number', '0.01')}

          <div class="col-12">
            <h6 class="text-primary border-bottom pb-2">Clinical Notes</h6>
          </div>
          <div class="col-12 col-md-6">
            <label class="form-label">Management</label>
            <textarea class="form-control" name="management" rows="2"></textarea>
          </div>
          <div class="col-12 col-md-6">
            <label class="form-label">Follow-up Visitation</label>
            <textarea class="form-control" name="followup_visitation" rows="2"></textarea>
          </div>
          <div class="col-12 col-md-6">
            <label class="form-label">Chief Complaint</label>
            <textarea class="form-control" name="chief_complaint" rows="2"></textarea>
          </div>
          <div class="col-12 col-md-6">
            <label class="form-label">Medical History</label>
            <textarea class="form-control" name="medical_history" rows="2"></textarea>
          </div>

          <div class="col-12">
            <h6 class="text-primary border-bottom pb-2">Checkup and Purchase</h6>
          </div>
          <div class="col-12 col-md-4">
            <label class="form-label">Purchase Type</label>
            <select class="form-select" name="purchase_type" id="patientPurchaseType">
              <option value="frames_only">Frames Only</option>
              <option value="anti_rad">Anti-Rad Glasses</option>
              <option value="reading_glasses">Reading Glasses</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div class="col-12 col-md-4">
            <label class="form-label">Checkup Status</label>
            <select class="form-select" name="checkup_status">
              <option value="with_checkup">With Checkup</option>
              <option value="without_checkup">Without Checkup</option>
            </select>
          </div>
          <div class="col-12 col-md-4">
            <label class="form-label">Checkup Fee (₱)</label>
            <input class="form-control" name="checkup_fee" id="patientCheckupFee"
              type="number" min="0" step="0.01" value="0">
          </div>
          <div class="col-12">
            <small class="text-muted">
              Choosing Frames Only sets the fee to 0. You can still enter a different fee.
            </small>
          </div>
        </div>

        <div class="d-flex gap-2 mt-4">
          <button type="submit" class="btn btn-primary" id="savePatientRecord">
            <i class="bi bi-save"></i> Save Examination
          </button>
          <button type="button" class="btn btn-outline-secondary" id="cancelPatientRecord">
            Cancel
          </button>
        </div>
      </form>
    </div>
  `;

  if (record) {
    const form = document.querySelector('#patientRecordFormElement');

    Object.entries(record).forEach(([key, value]) => {
      if (key === 'eye_conditions') return;
      const field = form.elements.namedItem(key);
      if (field) field.value = value ?? '';
    });

    const savedConditions = Array.isArray(record.eye_conditions)
      ? record.eye_conditions
      : [];

    form.querySelectorAll('input[name="eye_conditions"]').forEach(input => {
      input.checked = savedConditions.includes(input.value);
    });

    document.querySelector('#savePatientRecord').innerHTML =
      '<i class="bi bi-save"></i> Update Examination';
  }

  area.querySelectorAll('input[name="eye_conditions"]').forEach(input => {
    input.addEventListener('change', () => {
      const normal = area.querySelector('input[name="eye_conditions"][value="Normal"]');
      if (input.value === 'Normal' && input.checked) {
        area.querySelectorAll('input[name="eye_conditions"]').forEach(option => {
          if (option !== input) option.checked = false;
        });
      } else if (input.checked && normal) {
        normal.checked = false;
      }
    });
  });

  const close = () => { area.innerHTML = ''; };
  document.querySelector('#closePatientRecordForm').addEventListener('click', close);
  document.querySelector('#cancelPatientRecord').addEventListener('click', close);

  document.querySelector('#patientPurchaseType').addEventListener('change', event => {
    if (event.target.value === 'frames_only') {
      document.querySelector('#patientCheckupFee').value = '0';
    }
  });

  document.querySelector('#patientRecordFormElement').addEventListener('submit', event => {
    savePatientRecord(event, customer, record?.id || null);
  });

  area.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function savePatientRecord(event, customer, recordId = null) {
  event.preventDefault();

  const form = event.currentTarget;
  const button = document.querySelector('#savePatientRecord');
  const values = Object.fromEntries(new FormData(form).entries());
  values.eye_conditions = Array.from(
    form.querySelectorAll('input[name="eye_conditions"]:checked')
  ).map(input => input.value);

  const numericFields = [
    'rx_distance_od', 'rx_distance_os', 'rx_near_od', 'rx_near_os',
    'final_rx_od', 'final_rx_os', 'pupil_distance',
    'lens_price', 'frame_price', 'contact_price', 'checkup_fee'
  ];

  numericFields.forEach(key => {
    values[key] = values[key] === '' ? (key.endsWith('_price') || key === 'checkup_fee' ? 0 : null) : Number(values[key]);
  });

  values.customer_id = customer.id;

  button.disabled = true;
  button.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Saving...';

  const result = recordId
    ? await supabase.from('patient_records')
        .update(values)
        .eq('id', recordId)
        .eq('customer_id', customer.id)
        .select('id')
    : await supabase.from('patient_records').insert(values);

  const error = result.error || (recordId && !result.data?.length
    ? { message: 'No record was updated. Check the UPDATE policy on patient_records in Supabase.' }
    : null);

  if (error) {
    showMessage(`Unable to save examination: ${error.message}`, 'danger');
    button.disabled = false;
    button.innerHTML = recordId
      ? '<i class="bi bi-save"></i> Update Examination'
      : '<i class="bi bi-save"></i> Save Examination';
    return;
  }

  document.querySelector('#patientRecordForm').innerHTML = '';
  showMessage(
    recordId
      ? 'Patient examination record updated successfully.'
      : 'Patient examination record saved successfully.',
    'success'
  );
  await loadPatientRecords(customer);
}

async function loadPatientRecords(customer) {
  const area = document.querySelector('#patientRecordsList');
  if (!area) return;

  const { data, error } = await supabase
    .from('patient_records')
    .select('*')
    .eq('customer_id', customer.id)
    .order('exam_date', { ascending: false });

  if (error) {
    area.innerHTML = `<div class="alert alert-danger">Unable to load patient records: ${esc(error.message)}</div>`;
    return;
  }

  if (!data?.length) {
    area.innerHTML = `
      <div class="text-center text-muted py-4">
        <i class="bi bi-clipboard2-pulse fs-2"></i>
        <p class="mb-0 mt-2">No examination records yet.</p>
      </div>
    `;
    return;
  }

  area.innerHTML = `
    <div class="table-responsive">
      <table class="table align-middle">
        <thead>
          <tr>
            <th>Exam Date</th>
            <th>Purchase Type</th>
            <th>Checkup</th>
            <th>Eye Conditions</th>
            <th>Fee</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          ${data.map(record => `
            <tr>
              <td>${record.exam_date ? new Date(`${record.exam_date}T00:00:00`).toLocaleDateString('en-PH') : '—'}</td>
              <td>${esc(record.purchase_type.replaceAll('_', ' '))}</td>
              <td>${record.checkup_status === 'with_checkup' ? 'With Checkup' : 'Without Checkup'}</td>
              <td>${esc((record.eye_conditions || []).join(', ') || '—')}</td>
              <td>${peso(record.checkup_fee)}</td>
              <td>
                <div class="d-flex flex-wrap gap-2">
                  <button class="btn btn-sm btn-outline-primary view-patient-record" data-id="${record.id}">
                    <i class="bi bi-eye"></i> View
                  </button>
                  <button class="btn btn-sm btn-outline-warning edit-patient-record" data-id="${record.id}">
                    <i class="bi bi-pencil-square"></i> Edit
                  </button>
                  <button class="btn btn-sm btn-outline-secondary print-patient-record" data-id="${record.id}">
                    <i class="bi bi-printer"></i> Print Slip
                  </button>
                </div>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
    <div class="small text-muted">${data.length} examination record${data.length === 1 ? '' : 's'}</div>
  `;

  area.querySelectorAll('.edit-patient-record').forEach(button => {
    button.addEventListener('click', () => {
      const record = data.find(item => item.id === Number(button.dataset.id));
      if (record) showPatientRecordForm(customer, record);
    });
  });

  area.querySelectorAll('.view-patient-record').forEach(button => {
    button.addEventListener('click', () => {
      const record = data.find(item => item.id === Number(button.dataset.id));
      if (record) printPatientSlip(customer, record, false);
    });
  });

  area.querySelectorAll('.print-patient-record').forEach(button => {
    button.addEventListener('click', () => {
      const record = data.find(item => item.id === Number(button.dataset.id));
      if (record) printPatientSlip(customer, record, true);
    });
  });
}

function printPatientSlip(customer, record, autoPrint = true) {
  const labels = {
    rx_distance_od: 'RX Distance OD',
    rx_distance_os: 'RX Distance OS',
    visual_acuity_distance_od: 'Visual Acuity Distance OD',
    visual_acuity_distance_os: 'Visual Acuity Distance OS',
    rx_near_od: 'RX Near OD',
    rx_near_os: 'RX Near OS',
    visual_acuity_near_od: 'Visual Acuity Near OD',
    visual_acuity_near_os: 'Visual Acuity Near OS',
    final_rx_od: 'Final RX OD',
    final_rx_os: 'Final RX OS',
    pupil_distance: 'Pupil Distance (PD)',
    lens_name: 'Lens Name',
    lens_price: 'Lens Price',
    frame_name: 'Frame Name',
    frame_price: 'Frame Price',
    contact_rx_distance: 'Contact RX Distance',
    contact_od: 'Contact OD',
    contact_os: 'Contact OS',
    contact_color: 'Contact Color',
    contact_brand: 'Contact Brand',
    contact_price: 'Contact Price',
    management: 'Management',
    followup_visitation: 'Follow-up Visitation',
    chief_complaint: 'Chief Complaint',
    medical_history: 'Medical History',
    eye_conditions: 'Eye Conditions',
    other_eye_condition: 'Other Eye Condition',
    examination_findings: 'Examination Findings / Notes'
  };

  const rows = Object.entries(labels)
    .filter(([key]) => {
      if (key === 'eye_conditions') return Array.isArray(record[key]) && record[key].length > 0;
      return record[key] !== null && record[key] !== '';
    })
    .map(([key, label]) => {
      const value = Array.isArray(record[key]) ? record[key].join(', ') : record[key];
      return `<tr><th>${esc(label)}</th><td>${esc(value)}</td></tr>`;
    })
    .join('');

  if (!autoPrint) {
    openModal({
      title: 'Patient Examination Slip',
      wide: true,
      confirmText: 'Print Slip',
      cancelText: 'Close',
      html: `
        <p><strong>${esc(customer.full_name)}</strong><br>Date examined: ${esc(record.exam_date || '—')}</p>
        <table class="table table-sm">
          ${rows}
          <tr><th>Purchase Type</th><td>${esc(record.purchase_type.replaceAll('_', ' '))}</td></tr>
          <tr><th>Checkup Status</th><td>${esc(record.checkup_status.replaceAll('_', ' '))}</td></tr>
          <tr><th>Checkup Fee</th><td>${peso(record.checkup_fee)}</td></tr>
        </table>`
    }).then(print => { if (print) printPatientSlip(customer, record, true); });
    return;
  }

  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    showMessage('Please allow pop-ups to print the patient slip.', 'warning');
    return;
  }

  printWindow.document.write(`
    <!doctype html>
    <html>
    <head>
      <title>Patient Examination Slip</title>
      <style>
        body{font-family:Arial,sans-serif;padding:28px;color:#111}
        h2,h3{text-align:center;margin:5px}
        .meta{margin:22px 0;line-height:1.8}
        table{width:100%;border-collapse:collapse}
        th,td{border:1px solid #bbb;padding:8px;text-align:left}
        th{width:38%;background:#f3f3f3}
        @media print{button{display:none}}
      </style>
    </head>
    <body>
      <h2>Eye-View Optical Clinic</h2>
      <h3>Patient Examination Slip</h3>
      <div class="meta">
        <strong>Patient:</strong> ${esc(customer.full_name)}<br>
        <strong>Age:</strong> ${esc(customer.age ?? '—')}<br>
        <strong>Address:</strong> ${esc(customer.address || '—')}<br>
        <strong>Contact:</strong> ${esc(customer.phone || '—')}<br>
        <strong>Occupation:</strong> ${esc(customer.occupation || '—')}<br>
        <strong>Senior / PWD ID:</strong> ${esc(customer.senior_pwd_id || '—')}<br>
        <strong>Date Examined:</strong> ${esc(record.exam_date || '—')}
      </div>
      <table>
        ${rows}
        <tr><th>Purchase Type</th><td>${esc(record.purchase_type.replaceAll('_', ' '))}</td></tr>
        <tr><th>Checkup Status</th><td>${esc(record.checkup_status.replaceAll('_', ' '))}</td></tr>
        <tr><th>Checkup Fee</th><td>${peso(record.checkup_fee)}</td></tr>
      </table>
      <p style="margin-top:50px">_____________________________<br>Examining Staff</p>
      ${autoPrint ? '<script>window.onload=()=>window.print();<\/script>' : '<button onclick="window.print()" style="margin-top:20px;padding:10px 18px;cursor:pointer">Print Slip</button>'}
    </body>
    </html>
  `);
  printWindow.document.close();
}

function showMessage(message, type) {
  const area = document.querySelector('#customerMessage');
  if (!area) return;

  area.innerHTML = message
    ? `<div class="alert alert-${type} alert-dismissible fade show" role="alert">
         ${esc(message)}
         <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
       </div>`
    : '';
}
