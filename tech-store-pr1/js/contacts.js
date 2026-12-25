document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('contact-form');
  if (!form) return;

  const nameInput = document.getElementById('user-name');
  const emailInput = document.getElementById('user-email');
  const messageInput = document.getElementById('user-message');

  const nameError = document.getElementById('name-error');
  const emailError = document.getElementById('email-error');
  const messageError = document.getElementById('message-error');
  const formResult = document.getElementById('form-result');

  function clearErrors() {
    [nameError, emailError, messageError].forEach((el) => {
      el.textContent = '';
    });
    [nameInput, emailInput, messageInput].forEach((el) => {
      el.classList.remove('input-invalid');
    });
    formResult.textContent = '';
    formResult.className = '';
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearErrors();

    let isValid = true;
    const name = nameInput.value.trim();
    const email = emailInput.value.trim();
    const message = messageInput.value.trim();

    if (name.length < 2) {
      nameError.textContent = 'Введите имя (минимум 2 символа)';
      nameInput.classList.add('input-invalid');
      isValid = false;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(email)) {
      emailError.textContent = 'Введите корректный email (например, name@mail.ru)';
      emailInput.classList.add('input-invalid');
      isValid = false;
    }

    if (message.length < 10) {
      messageError.textContent = 'Сообщение должно содержать не менее 10 символов';
      messageInput.classList.add('input-invalid');
      isValid = false;
    }

    if (!isValid) return;

    formResult.textContent = 'Отправка сообщения...';
    formResult.className = 'form-status';

    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, message }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        formResult.textContent = data.detail || 'Не удалось отправить сообщение. Проверьте поля.';
        formResult.className = 'form-status error';
        return;
      }

      formResult.textContent = `Спасибо, ${name}! Сообщение сохранено (№ ${data.id}).`;
      formResult.className = 'form-status success';
      form.reset();
    } catch (err) {
      formResult.textContent = 'Ошибка сети: сервер недоступен, попробуйте позже.';
      formResult.className = 'form-status error';
    }
  });
});