// Public-site scripts: login page helpers and contact form validation.

// --- Login page ---------------------------------------------------------
const loginForm = document.getElementById('login-form');
if (loginForm) {
  const params = new URLSearchParams(window.location.search);
  if (params.get('error')) {
    document.getElementById('login-error').textContent = 'Invalid email or password.';
  }
  const next = params.get('next');
  if (next && next.startsWith('/app')) document.getElementById('next').value = next;
}

// --- Contact form -------------------------------------------------------
const contactForm = document.getElementById('contact-form');
if (contactForm) {
  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function validate(values) {
    const errors = {};
    if (!values.name.trim()) errors.name = 'Name is required';
    if (!values.email.trim()) errors.email = 'Email is required';
    else if (!EMAIL_PATTERN.test(values.email.trim())) errors.email = 'Enter a valid email address';
    const message = values.message.trim();
    if (message.length < 10) errors.message = 'Message must be at least 10 characters';
    else if (message.length > 2000) errors.message = 'Message must be 2000 characters or fewer';
    return errors;
  }

  function showErrors(errors) {
    for (const field of ['name', 'email', 'message']) {
      const input = document.getElementById(field);
      document.getElementById(`${field}-error`).textContent = errors[field] || '';
      if (errors[field]) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
  }

  contactForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const status = document.getElementById('form-status');
    status.textContent = '';
    const values = Object.fromEntries(new FormData(contactForm));
    const errors = validate(values);
    showErrors(errors);
    if (Object.keys(errors).length) return;

    const response = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    const data = await response.json();
    if (response.ok) {
      contactForm.reset();
      status.textContent = "Thanks! Your message has been sent. We'll reply within 2 business days.";
    } else {
      showErrors(data.errors || {});
      status.textContent = 'Please fix the errors above.';
    }
  });
}
