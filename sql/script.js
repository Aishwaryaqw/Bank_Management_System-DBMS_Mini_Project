// script.js - Simple client‑side handling for the College Complaint Portal

// Prevent default form submission and show a success message.

document.addEventListener('DOMContentLoaded', function () {
  const form = document.getElementById('complaintForm');
  const statusMessage = document.getElementById('statusMessage');

  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault(); // In real app, you'd send data via fetch/AJAX.
      // Simple validation (already required attributes, but just in case)
      const requiredFields = form.querySelectorAll('input[required], textarea[required], select[required]');
      let allFilled = true;
      requiredFields.forEach(f => {
        if (!f.value.trim()) allFilled = false;
      });

      if (!allFilled) {
        alert('Please fill in all required fields.');
        return;
      }

      // Show a temporary success message.
      if (statusMessage) {
        statusMessage.textContent = '✅ Complaint submitted successfully! We will get back to you shortly.';
        statusMessage.style.color = '#28a745';
        setTimeout(() => {
          statusMessage.textContent = '';
        }, 5000);
      }
      // Reset form for demo purposes.
      form.reset();
    });
  }
});
