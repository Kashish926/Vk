// Login / register with OTP popup dialog
const API_BASE = 'http://localhost:5000';

document.addEventListener('DOMContentLoaded', () => {
  const tabs = document.querySelectorAll('.tab');
  const forms = document.querySelectorAll('.form');
  const otpModal = document.getElementById('otp-modal');
  const otpMobileText = document.getElementById('otp-mobile');
  const otpCodeInput = document.getElementById('otp-code');
  const otpMessage = document.getElementById('otp-message');
  const otpSubmit = document.getElementById('otp-submit');
  const otpResend = document.getElementById('otp-resend');
  const otpClose = document.querySelector('.otp-close');

  let currentMobile = '';
  let currentEndpoint = '';
  let currentPayload = null;

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      const target = tab.getAttribute('data-target');
      forms.forEach(f => {
        if (f.id === target) f.classList.add('active');
        else f.classList.remove('active');
      });
      window.scrollTo({ top: document.querySelector('.card').offsetTop - 20, behavior: 'smooth' });
    });
  });

  function toast(msg, ok = true) {
    const el = document.createElement('div');
    el.textContent = msg;
    el.style.position = 'fixed';
    el.style.right = '18px';
    el.style.bottom = '18px';
    el.style.background = ok ? '#1f8b4f' : '#c23d3d';
    el.style.color = '#fff';
    el.style.padding = '10px 14px';
    el.style.borderRadius = '8px';
    el.style.boxShadow = '0 6px 18px rgba(0,0,0,0.18)';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2800);
  }

  function openOTPModal(mobile) {
    currentMobile = mobile;
    otpMobileText.textContent = mobile;
    otpCodeInput.value = '';
    otpMessage.textContent = '';
    otpModal.hidden = false;
    otpCodeInput.focus();
  }

  function closeOTPModal() {
    otpModal.hidden = true;
    otpCodeInput.value = '';
    otpMessage.textContent = '';
    currentMobile = '';
    currentEndpoint = '';
    currentPayload = null;
  }

  async function sendAuthRequest(endpoint, payload) {
    try {
      const response = await fetch(`${API_BASE}/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!data.success) {
        toast(data.message || 'Unable to complete request', false);
        return null;
      }
      return data;
    } catch (err) {
      toast('Server unreachable. Check backend.', false);
      return null;
    }
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    const enrollment = document.getElementById('login-enrollment').value.trim();
    const mobile = document.getElementById('login-mobile').value.trim();

    if (!enrollment && !mobile) {
      toast('Enter enrollment number or mobile number', false);
      return;
    }
    if (mobile && !/^\d{10}$/.test(mobile)) {
      toast('Enter a valid 10-digit mobile number', false);
      return;
    }

    const payload = { enrollment: enrollment || undefined, mobile: mobile || undefined };
    const data = await sendAuthRequest('login', payload);
    if (!data) return;

    currentEndpoint = 'login';
    currentPayload = payload;
    openOTPModal(data.user_mobile || mobile);
    toast('OTP sent. Enter it in the popup to login.');
  }

  async function handleRegisterSubmit(e) {
    e.preventDefault();
    const enrollment = document.getElementById('enrollment').value.trim();
    const name = document.getElementById('fullname').value.trim();
    const mobile = document.getElementById('reg-mobile').value.trim();
    const email = document.getElementById('email').value.trim();
    const aadhaar = document.getElementById('aadhaar').value.trim();
    const dept = document.getElementById('department').value;

    if (!enrollment) { toast('Enrollment number required', false); return; }
    if (!name) { toast('Full name required', false); return; }
    if (!/^\d{10}$/.test(mobile)) { toast('Enter valid 10-digit mobile', false); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast('Enter valid email', false); return; }
    if (!/^[0-9]{12}$/.test(aadhaar)) { toast('Enter valid 12-digit Aadhaar', false); return; }
    if (!dept) { toast('Select department', false); return; }

    const payload = { enrollment, name, mobile, email, aadhaar, dept };
    const data = await sendAuthRequest('register', payload);
    if (!data) return;

    currentEndpoint = 'register';
    currentPayload = payload;
    openOTPModal(mobile);
    toast('Signup successful. Enter OTP to complete registration.');
  }

  async function verifyOTP() {
    const otp = otpCodeInput.value.trim();
    if (!/^\d{6}$/.test(otp)) {
      otpMessage.textContent = 'Enter a valid 6-digit OTP';
      return;
    }
    otpMessage.textContent = '';

    const data = await sendAuthRequest('verify_otp', { mobile: currentMobile, otp });
    if (!data) return;

    if (data.user) {
      localStorage.setItem('guni_user', JSON.stringify(data.user));
      toast('OTP verified. Login successful!');
      setTimeout(() => {
        window.location.href = 'homepage.html';
      }, 900);
    } else {
      toast('OTP verified but login data missing.', false);
    }
  }

  async function resendOTP() {
    if (!currentEndpoint || !currentPayload) {
      toast('No OTP request in progress', false);
      return;
    }
    const data = await sendAuthRequest(currentEndpoint, currentPayload);
    if (!data) return;
    openOTPModal(data.user_mobile || currentPayload.mobile);
    toast('OTP resent to your mobile.');
  }

  document.getElementById('login').addEventListener('submit', handleLoginSubmit);
  document.getElementById('register').addEventListener('submit', handleRegisterSubmit);
  otpSubmit.addEventListener('click', verifyOTP);
  otpResend.addEventListener('click', resendOTP);
  otpClose.addEventListener('click', closeOTPModal);
  otpModal.addEventListener('click', e => {
    if (e.target === otpModal) closeOTPModal();
  });
});
