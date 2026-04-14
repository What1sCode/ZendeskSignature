const express = require('express');
const axios = require('axios');
const app = express();

// Configuration - USE ENVIRONMENT VARIABLES
const ZENDESK_DOMAIN = process.env.ZENDESK_DOMAIN || 'https://elotouchcare.zendesk.com';
const API_TOKEN = process.env.ZENDESK_API_TOKEN;
const ZENDESK_EMAIL = process.env.ZENDESK_EMAIL;

// Middleware
app.use(express.json());
app.use(express.static('public'));

// CORS middleware
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// Helper function to create authenticated Zendesk API headers
function getZendeskHeaders() {
  const authString = Buffer.from(`${ZENDESK_EMAIL}/token:${API_TOKEN}`).toString('base64');
  return {
    'Content-Type': 'application/json',
    'Authorization': `Basic ${authString}`
  };
}

// Update user signature endpoint
app.post('/api/update-signature', async (req, res) => {
  try {
    const { agentEmail, signatureHTML } = req.body;
    
    if (!agentEmail || !signatureHTML) {
      return res.status(400).json({ 
        success: false, 
        error: 'Missing required fields: agentEmail and signatureHTML' 
      });
    }
    
    console.log(`Updating signature for ${agentEmail}`);
    
    // Find user by email
    const searchResponse = await axios.get(
      `${ZENDESK_DOMAIN}/api/v2/users/search.json?query=${encodeURIComponent(agentEmail)}`,
      { headers: getZendeskHeaders() }
    );
    
    if (searchResponse.data.users.length === 0) {
      return res.status(404).json({
        success: false,
        error: `No user found with email: ${agentEmail}`
      });
    }
    
    const userId = searchResponse.data.users[0].id;
    const userName = searchResponse.data.users[0].name;
    
    // Update user's signature
    await axios.put(
      `${ZENDESK_DOMAIN}/api/v2/users/${userId}.json`,
      {
        user: {
          signature: signatureHTML
        }
      },
      { headers: getZendeskHeaders() }
    );
    
    console.log(`✅ Signature updated for user ${userId} (${agentEmail})`);
    
    res.json({
      success: true,
      userId: userId,
      userName: userName,
      message: 'Signature updated successfully'
    });
    
  } catch (error) {
    console.error('Error updating signature:', error.response?.data || error.message);
    res.status(500).json({
      success: false,
      error: error.response?.data?.error || error.message
    });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    zendesk_domain: ZENDESK_DOMAIN
  });
});

// Serve the signature generator page
app.get('/', (req, res) => {
  res.send(`
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Elo/Zebra Email Signature Generator</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: Arial, sans-serif; background: #f5f5f5; padding: 20px; }
        .container { max-width: 1200px; margin: 0 auto; background: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        h1 { color: #000; margin-bottom: 10px; }
        .subtitle { color: #666; margin-bottom: 30px; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 30px; }
        .form-group { margin-bottom: 15px; }
        label { display: block; margin-bottom: 5px; font-weight: bold; font-size: 14px; }
        input { width: 100%; padding: 10px; border: 1px solid #ccc; border-radius: 4px; font-size: 14px; }
        input:focus { outline: none; border-color: #000; }
        button { width: 100%; padding: 12px; border: none; border-radius: 4px; font-size: 14px; font-weight: bold; cursor: pointer; margin-bottom: 10px; }
        .btn-primary { background: #000; color: #fff; }
        .btn-primary:hover { background: #333; }
        .btn-primary:disabled { background: #ccc; cursor: not-allowed; }
        .btn-secondary { background: #fff; color: #000; border: 1px solid #000; }
        .btn-secondary:hover { background: #f5f5f5; }
        .preview-box { border: 1px solid #ddd; border-radius: 4px; padding: 20px; background: #fafafa; min-height: 400px; }
        .status { margin-top: 15px; padding: 12px; border-radius: 4px; font-size: 14px; }
        .status.success { background: #efe; border: 1px solid #cfc; }
        .status.error { background: #fee; border: 1px solid #fcc; }
        .section-divider { border-top: 2px solid #eee; padding-top: 20px; margin-top: 30px; }
        small { color: #666; font-size: 12px; display: block; margin-top: 5px; }
        @media (max-width: 768px) { .grid { grid-template-columns: 1fr; } }
    </style>
</head>
<body>
    <div class="container">
        <h1>Elo/Zebra Email Signature Generator</h1>
        <p class="subtitle">Generate and automatically update your Zendesk email signature</p>
        
        <div class="grid">
            <div>
                <h2 style="font-size: 18px; margin-bottom: 20px;">Your Information</h2>
                
                <div class="form-group">
                    <label>Name *</label>
                    <input type="text" id="name" value="Josh Davidson" placeholder="Josh Davidson">
                </div>
                
                <div class="form-group">
                    <label>Title *</label>
                    <input type="text" id="title" value="Technical Services Manager" placeholder="Technical Services Manager">
                </div>
                
                <div class="form-group">
                    <label>Email *</label>
                    <input type="email" id="email" value="Josh.Davidson@ELOTOUCH.com" placeholder="your.name@elotouch.com">
                </div>
                
                <div class="form-group">
                    <label>Phone *</label>
                    <input type="tel" id="phone" value="+1 (844) 435-6832" placeholder="+1 (844) 435-6832">
                </div>
                
                <div class="form-group">
                    <label>Office Address *</label>
                    <input type="text" id="address" value="2430 Berkekamp Lane, Knoxville, TN 37231" placeholder="2430 Berkekamp Lane, Knoxville, TN 37231">
                </div>
                
                <div class="section-divider">
                    <h3 style="font-size: 16px; margin-bottom: 15px;">Update Zendesk</h3>
                    
                    <div class="form-group">
                        <label>Agent Zendesk Email</label>
                        <input type="email" id="agentEmail" placeholder="agent@elotouch.com">
                        <small>Enter the email address of the Zendesk agent whose signature you want to update</small>
                    </div>
                    
                    <button class="btn-primary" id="updateBtn" onclick="updateZendeskSignature()">Update Zendesk Signature</button>
                    <button class="btn-secondary" onclick="copySignatureHTML()">Copy HTML to Clipboard</button>
                    
                    <div id="status"></div>
                </div>
            </div>
            
            <div>
                <h2 style="font-size: 18px; margin-bottom: 20px;">Preview</h2>
                <div class="preview-box" id="preview"></div>
                <p style="font-size: 12px; color: #666; margin-top: 10px;">
                    This is how your signature will appear in outgoing emails from Zendesk.
                </p>
            </div>
        </div>
    </div>
    
    <script>
        const ELO_LOGO = 'data:image/svg+xml;base64,PHN2ZyB2ZXJzaW9uPSIxLjEiIGlkPSJMYXllcl8xIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHg9IjBweCIgeT0iMHB4IiB2aWV3Qm94PSIwIDAgMjQyMy42NyAyMjk1LjA4Ij48Zz48cG9seWdvbiBwb2ludHM9IjEzNjEuMDcsMjA0My4yNiAxMzYxLjA1LDIwNDMuMjYgMTM2MS4wNSwzMDIuMjIgMTA0OC45NiwzMDIuMjIgMTA0OC45NiwyMDQzLjI2IDEwNDkuMDEsMjA0My4yNiIvPjxwYXRoIGQ9Ik00ODIuNCwyMDU3LjFjLTc0LjEyLDAtMTY0LjY2LTE0LjItMTY0LjY2LTE0LjJjLTEzOS4zMi0zMi44OC0yMjEuNTgtMTEwLjI3LTIyMS41OC0yMTcuMjdWODYyLjE5IGMwLTE0NC4yNywxNDkuNTgtMjM0Ljc0LDM4Ni45My0yMzQuNzRjMjM3LjMxLDAsMzg2Ljg2LDkwLjQ3LDM4Ni44NiwyMzQuNzR2NTEzLjVINDA4LjI3djQ0NS4wNWMwLDYzLjU5LDI5LjI1LDY4LjQ1LDc0LjgxLDY4LjQ1IGM0NS41MSwwLDc0Ljc3LTQuODYsNzQuNzctNjguNDV2LTMyNy42NWgzMTIuMDl2MzMyLjU0YzAsMTA3LjIzLTgyLjYzLDE4NC43My0yMjIuNDksMjE3LjQ3djAuMTYgQzY0Ny40NSwyMDQzLjI2LDU0OS42OCwyMDU3LjEsNDgyLjQsMjA1Ny4xeiBNNTU3Ljg1LDg2Ny4xYzAtNjMuNTktMjkuMjYtNjguNDctNzQuNzctNjguNDdjLTQ1LjU2LDAtNzQuODEsNC44OC03NC44MSw2OC40NyB2MzQ0Ljc3aDE0OS41OFY4NjcuMXoiLz48cGF0aCBkPSJNMTkzNi4zLDIwNTcuMjhjLTY3LjIxLDAtMTczLjkyLTE0LjAxLTE3My45Mi0xNC4wMWwtMS4yNC0wLjIxYy0xMzkuNzUtMzIuNzctMjIyLjI2LTExMC4yNS0yMjIuMjYtMjE3LjQyVjg2Mi4xOSBjMC0xNDQuMjcsMTQ5LjU0LTIzNC43NCwzODYuODYtMjM0Ljc0YzIzNy4zNSwwLDM4Ni44Nyw5MC40NywzODYuODcsMjM0Ljc0djk2My40NGMwLDEwNy4zNi04Mi43NSwxODQuOTItMjIyLjg4LDIxNy41N2wwLjU3LDAuMDYgQzIwOTAuMjksMjA0My4yNiwyMDAwLjUyLDIwNTcuMjgsMTkzNi4zLDIwNTcuMjh6IE0yMDAwLjUyLDg2Ny4xYzAtNjMuNTktMjkuMjYtNjguNDctNzQuNzgtNjguNDdzLTc0Ljc3LDQuODgtNzQuNzcsNjguNDd2OTUzLjY0IGMwLDYzLjU2LDI5LjI1LDY4LjQ1LDc0Ljc3LDY4LjQ1czc0Ljc4LTQuODYsNzQuNzgtNjguNDVWODY3LjF6Ii8+PHBvbHlnb24gcG9pbnRzPSI5MC41NiwzMDAuMzcgOTAuNTYsNTI3LjU0IDg3Ny44Miw1MjcuNTIgODc3LjgyLDMwMC4zNyIvPjwvZz48L3N2Zz4=';
        const ZEBRA_LOGO = 'https://www.zebra.com/content/dam/zebra_new_ia/en-us/campaigns/rebrand-2023/zebra-logo.png';
        
        function generateSignatureHTML() {
            const name = document.getElementById('name').value;
            const title = document.getElementById('title').value;
            const email = document.getElementById('email').value;
            const phone = document.getElementById('phone').value;
            const address = document.getElementById('address').value;
            
            return \`<table cellpadding="0" cellspacing="0" border="0" style="font-family: Arial, sans-serif; font-size: 12px; line-height: 1.4; color: #000000;">
  <tr>
    <td style="padding-bottom: 10px;">
      <img src="\${ELO_LOGO}" alt="Elo" style="height: 50px; width: auto; display: block;" />
    </td>
  </tr>
  <tr>
    <td style="padding-bottom: 5px;">
      <strong style="font-size: 14px;">\${name}</strong>
    </td>
  </tr>
  <tr>
    <td style="padding-bottom: 10px; font-size: 11px;">
      \${title}
    </td>
  </tr>
  <tr>
    <td style="padding-bottom: 5px; font-size: 10px; color: #666;">
      NOW PART OF<br/>ZEBRA TECHNOLOGIES
    </td>
  </tr>
  <tr>
    <td style="border-top: 1px solid #000; padding-top: 10px; padding-bottom: 5px;">
      \${address}
    </td>
  </tr>
  <tr>
    <td style="padding-bottom: 5px;">
      <a href="mailto:\${email}" style="color: #0066cc; text-decoration: none;">\${email}</a> | <a href="tel:\${phone.replace(/[^0-9+]/g, '')}" style="color: #0066cc; text-decoration: none;">\${phone}</a>
    </td>
  </tr>
  <tr>
    <td style="padding-bottom: 10px;">
      Learn more about Elo at: <a href="https://www.elotouch.com" style="color: #0066cc; text-decoration: none;">EloTouch.com</a>
    </td>
  </tr>
  <tr>
    <td style="border-top: 1px solid #000; padding-top: 10px;">
      <table cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td style="padding-right: 10px; vertical-align: middle;">
            <img src="\${ZEBRA_LOGO}" alt="Zebra" style="height: 24px; width: auto;" />
          </td>
          <td style="vertical-align: middle;">
            <a href="https://www.linkedin.com/company/zebra-technologies" style="margin-right: 8px;"><img src="https://cdn-icons-png.flaticon.com/512/174/174857.png" alt="LinkedIn" style="height: 20px; width: 20px;" /></a>
            <a href="https://www.youtube.com/zebratechnologies" style="margin-right: 8px;"><img src="https://cdn-icons-png.flaticon.com/512/174/174883.png" alt="YouTube" style="height: 20px; width: 20px;" /></a>
            <a href="https://twitter.com/ZebraTechnology" style="margin-right: 8px;"><img src="https://cdn-icons-png.flaticon.com/512/733/733579.png" alt="X" style="height: 20px; width: 20px;" /></a>
            <a href="https://www.facebook.com/ZebraTechnology" style="margin-right: 8px;"><img src="https://cdn-icons-png.flaticon.com/512/174/174848.png" alt="Facebook" style="height: 20px; width: 20px;" /></a>
            <a href="https://www.instagram.com/zebratechnologies/"><img src="https://cdn-icons-png.flaticon.com/512/174/174855.png" alt="Instagram" style="height: 20px; width: 20px;" /></a>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>\`;
        }
        
        function updatePreview() {
            document.getElementById('preview').innerHTML = generateSignatureHTML();
        }
        
        async function updateZendeskSignature() {
            const agentEmail = document.getElementById('agentEmail').value;
            const statusDiv = document.getElementById('status');
            const updateBtn = document.getElementById('updateBtn');
            
            if (!agentEmail) {
                statusDiv.className = 'status error';
                statusDiv.textContent = '❌ Please enter the agent email address';
                return;
            }
            
            updateBtn.disabled = true;
            updateBtn.textContent = 'Updating...';
            statusDiv.className = 'status';
            statusDiv.textContent = '⏳ Updating signature...';
            
            try {
                const signatureHTML = generateSignatureHTML();
                
                const response = await fetch('/api/update-signature', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        agentEmail: agentEmail,
                        signatureHTML: signatureHTML
                    })
                });
                
                const data = await response.json();
                
                if (!response.ok || !data.success) {
                    throw new Error(data.error || 'Failed to update signature');
                }
                
                const name = document.getElementById('name').value;
                statusDiv.className = 'status success';
                statusDiv.textContent = \`✅ Signature updated successfully for \${data.userName}!\`;
                
            } catch (error) {
                statusDiv.className = 'status error';
                statusDiv.textContent = \`❌ Error: \${error.message}\`;
                console.error('Error:', error);
            } finally {
                updateBtn.disabled = false;
                updateBtn.textContent = 'Update Zendesk Signature';
            }
        }
        
        function copySignatureHTML() {
            const html = generateSignatureHTML();
            navigator.clipboard.writeText(html).then(() => {
                const statusDiv = document.getElementById('status');
                statusDiv.className = 'status success';
                statusDiv.textContent = '✅ Signature HTML copied to clipboard!';
                setTimeout(() => {
                    statusDiv.textContent = '';
                    statusDiv.className = '';
                }, 3000);
            });
        }
        
        document.querySelectorAll('input').forEach(input => {
            input.addEventListener('input', updatePreview);
        });
        
        updatePreview();
    </script>
</body>
</html>
  `);
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Signature Generator running on port ${PORT}`);
  console.log(`Open in browser: http://localhost:${PORT}`);
});

module.exports = app;
