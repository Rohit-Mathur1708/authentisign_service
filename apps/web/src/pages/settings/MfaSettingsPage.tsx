import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { mfaApi } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { PageSpinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import { Shield, ShieldCheck, ShieldOff, Copy } from "lucide-react";

export default function MfaSettingsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [enrollmentData, setEnrollmentData] = useState<{
    enrollmentId: string;
    secret: string;
    otpauthUrl: string;
    recoveryCodes: string[];
  } | null>(null);
  const [verifyCode, setVerifyCode] = useState("");
  const [showRecoveryCodes, setShowRecoveryCodes] = useState(false);

  const { data: status, isLoading } = useQuery({
    queryKey: ["mfa", "status"],
    queryFn: mfaApi.getStatus,
  });

  const enrollMutation = useMutation({
    mutationFn: () => mfaApi.enroll("TOTP"),
    onSuccess: (data) => {
      setEnrollmentData(data);
    },
    onError: () => toast("Failed to start MFA enrollment", "error"),
  });

  const verifyMutation = useMutation({
    mutationFn: () => mfaApi.verify(enrollmentData!.enrollmentId, verifyCode),
    onSuccess: () => {
      toast("MFA enabled successfully", "success");
      setShowRecoveryCodes(true);
      queryClient.invalidateQueries({ queryKey: ["mfa", "status"] });
    },
    onError: () => {
      toast("Invalid code. Please try again.", "error");
      setVerifyCode("");
    },
  });

  const disableMutation = useMutation({
    mutationFn: () => mfaApi.disable(),
    onSuccess: () => {
      toast("MFA disabled", "success");
      setEnrollmentData(null);
      setShowRecoveryCodes(false);
      queryClient.invalidateQueries({ queryKey: ["mfa", "status"] });
    },
    onError: () => toast("Failed to disable MFA", "error"),
  });

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast("Copied to clipboard", "success");
  };

  if (isLoading) return <PageSpinner />;

  const isEnabled = status?.enabled;

  // Show recovery codes after successful enrollment
  if (showRecoveryCodes && enrollmentData?.recoveryCodes) {
    return (
      <div className="mx-auto max-w-lg">
        <h1 className="mb-6 text-2xl font-bold text-white">
          Recovery Codes
        </h1>
        <Card>
          <div className="space-y-4">
            <div className="rounded-md bg-yellow-500/10 p-3 text-sm text-yellow-300">
              <strong>Save these codes!</strong> You can use each recovery code
              once if you lose access to your authenticator app.
            </div>
            <div className="grid grid-cols-2 gap-2 rounded-md bg-[#13112a] p-4 font-mono text-sm">
              {enrollmentData.recoveryCodes.map((code, i) => (
                <div key={i} className="text-purple-200">
                  {code}
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                onClick={() =>
                  copyToClipboard(enrollmentData.recoveryCodes.join("\n"))
                }
              >
                <Copy className="mr-2 h-4 w-4" /> Copy codes
              </Button>
              <Button
                onClick={() => {
                  setShowRecoveryCodes(false);
                  setEnrollmentData(null);
                }}
              >
                Done
              </Button>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-6 text-2xl font-bold text-white">
        Two-Factor Authentication
      </h1>

      <Card>
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            {isEnabled ? (
              <ShieldCheck className="h-8 w-8 text-green-500" />
            ) : (
              <Shield className="h-8 w-8 text-purple-300/40" />
            )}
            <div>
              <h2 className="font-semibold text-white">Authenticator App</h2>
              <p className="text-sm text-purple-300/40">
                Use an app like Google Authenticator or Authy
              </p>
            </div>
          </div>
          <Badge variant={isEnabled ? "COMPLETED" : "DRAFT"}>
            {isEnabled ? "Enabled" : "Disabled"}
          </Badge>
        </div>

        {isEnabled && !enrollmentData ? (
          <div className="space-y-4">
            <p className="text-sm text-purple-300/50">
              Two-factor authentication is currently enabled. You'll be asked
              for a code from your authenticator app when signing in.
            </p>
            <Button
              variant="danger"
              onClick={() => disableMutation.mutate()}
              loading={disableMutation.isPending}
            >
              <ShieldOff className="mr-2 h-4 w-4" /> Disable MFA
            </Button>
          </div>
        ) : enrollmentData ? (
          <div className="space-y-4">
            <p className="text-sm text-purple-300/50">
              Scan this QR code with your authenticator app, then enter the
              6-digit code to verify.
            </p>

            {/* OTP Auth URL for manual entry */}
            <div className="rounded-md bg-[#13112a] p-3">
              <p className="mb-1 text-xs font-medium text-purple-300/40">
                Manual setup key:
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 break-all text-xs text-purple-200">
                  {enrollmentData.secret}
                </code>
                <button
                  onClick={() => copyToClipboard(enrollmentData.secret)}
                  className="rounded p-1 text-purple-300/40 hover:bg-[#0f0e22]/[0.08] hover:text-purple-300/50"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* QR Code display via image */}
            <div className="flex justify-center">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(enrollmentData.otpauthUrl)}`}
                alt="MFA QR Code"
                className="rounded-md border"
                width={200}
                height={200}
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-purple-200">
                Verification code
              </label>
              <Input
                value={verifyCode}
                onChange={(e) =>
                  setVerifyCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="Enter 6-digit code"
                maxLength={6}
              />
            </div>

            <div className="flex gap-2">
              <Button
                onClick={() => verifyMutation.mutate()}
                loading={verifyMutation.isPending}
                disabled={verifyCode.length !== 6}
              >
                Verify & Enable
              </Button>
              <Button
                variant="secondary"
                onClick={() => setEnrollmentData(null)}
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-purple-300/50">
              Add an extra layer of security to your account by enabling
              two-factor authentication.
            </p>
            <Button
              onClick={() => enrollMutation.mutate()}
              loading={enrollMutation.isPending}
            >
              <Shield className="mr-2 h-4 w-4" /> Set up MFA
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
