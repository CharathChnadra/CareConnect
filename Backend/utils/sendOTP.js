import transporter from "../config/email.js";

const sendOTP = async (email, otp) => {
    const mailOptions = {
        from: `"CareConnect" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: "CareConnect - Email Verification OTP",

        html: `
            <div style="font-family: Arial; padding: 20px;">
                <h2>Welcome to CareConnect!</h2>

                <p>Thank you for registering.</p>

                <p>Your email verification OTP is:</p>

                <h1 style="color: #2563eb; letter-spacing: 8px;">
                    ${otp}
                </h1>

                <p>This OTP is valid for 5 minutes.</p>

                <p>Please do not share this OTP with anyone.</p>

                <br>
                <p>Regards,<br>CareConnect Team</p>
            </div>
        `
    };

    await transporter.sendMail(mailOptions);
};

export default sendOTP;