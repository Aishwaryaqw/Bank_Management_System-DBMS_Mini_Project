const puppeteer = require('puppeteer');

(async () => {
  try {
    const browser = await puppeteer.launch();
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });

    console.log('Navigating to login page...');
    await page.goto('http://localhost:3001');
    await new Promise(r => setTimeout(r, 1000));
    await page.screenshot({ path: 'login_screen.png' });
    console.log('Saved login_screen.png');

    console.log('Navigating to signup page...');
    await page.click('#show-signup');
    await new Promise(r => setTimeout(r, 1000));
    await page.screenshot({ path: 'signup_screen.png' });
    console.log('Saved signup_screen.png');

    console.log('Creating user account...');
    await page.type('#reg-name', 'John Doe');
    await page.type('#reg-pin', '1111');
    await page.select('#reg-type', 'Savings');
    await page.type('#reg-balance', '1000');
    await page.click('#signup-form button[type="submit"]');
    
    await new Promise(r => setTimeout(r, 2000));
    // It should switch to login automatically. Type PIN.
    await page.type('#login-pin', '1111');
    await page.click('#login-form button[type="submit"]');

    console.log('Waiting for user dashboard...');
    await new Promise(r => setTimeout(r, 2000));
    await page.screenshot({ path: 'user_dashboard.png' });
    console.log('Saved user_dashboard.png');

    console.log('Opening chatbot...');
    await page.click('#chatbot-toggle');
    await new Promise(r => setTimeout(r, 1000));
    await page.screenshot({ path: 'chatbot_screen.png' });
    console.log('Saved chatbot_screen.png');

    console.log('Logging out...');
    await page.click('#logout-btn');
    await new Promise(r => setTimeout(r, 1000));

    console.log('Logging in as admin...');
    // Clear input
    await page.evaluate(() => document.getElementById('login-account').value = '');
    await page.type('#login-account', 'admin');
    await page.evaluate(() => document.getElementById('login-pin').value = '');
    await page.type('#login-pin', 'admin');
    await page.click('#login-form button[type="submit"]');
    
    // Wait for admin dashboard to load
    await new Promise(r => setTimeout(r, 2000));
    await page.screenshot({ path: 'admin_dashboard.png' });
    console.log('Saved admin_dashboard.png');

    await browser.close();
  } catch (error) {
    console.error('Error:', error);
  }
})();
