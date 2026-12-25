# AWS Rekognition liveness — operator setup checklist

Nothing in this file has been executed against a real AWS account. The adapter,
STS endpoint and Amplify UI are implemented and unit-tested with mocked clients
only.

## 1. Create the Collection

- Pick a supported region (for Uzbekistan operations, `ap-south-1` Mumbai is the
  closest documented Face Liveness region; confirm current availability).
- Create a private Rekognition Collection, e.g. `mario-pizza-face-prod`.
- Keep one Collection per environment; never share staging and production.

Set: `FACE_VERIFICATION_ADAPTER=rekognition`,
`FACE_REKOGNITION_COLLECTION_ID=<collection>`,
`FACE_REKOGNITION_REGION=<region>`, `FACE_REKOGNITION_THRESHOLD=90`.

## 2. Backend IAM role

The backend must be able to call: `rekognition:CreateFaceLivenessSession`,
`rekognition:GetFaceLivenessSessionResults`, `rekognition:IndexFaces`,
`rekognition:SearchFacesByImage`, `rekognition:DeleteFaces`, `sts:AssumeRole`.

The **client** role (assumed via STS by the backend) only needs:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "rekognition:StartFaceLivenessSession",
      "Resource": "*"
    }
  ]
}
```

`StartFaceLivenessSession` has no resource-level or session condition keys in
AWS, so session ownership and single-use are enforced by the backend cache
checks. Restrict the STS trust policy to the backend role and require an
`ExternalId`:

```json
{
  "Effect": "Allow",
  "Principal": {"AWS": "arn:aws:iam::<account>:role/<backend-role>"},
  "Action": "sts:AssumeRole",
  "Condition": {"StringEquals": {"sts:ExternalId": "<external-id>"}}
}
```

Set `FACE_LIVENESS_ROLE_ARN` and `FACE_LIVENESS_EXTERNAL_ID` from the secret
manager. Never put these values in Git.

## 3. Staging verification (operator)

- [ ] Confirm `boto3` is installed in the backend image.
- [ ] Confirm no `MockFaceAdapter` is active: Face status endpoint must report
      `RekognitionFaceAdapter` and `service_online=true`.
- [ ] Grant consent as a staging employee, start a liveness session, complete
      the Amplify challenge.
- [ ] Verify `REAL` decision produces `VERIFIED` only after 1:1 match.
- [ ] Verify `SPOOF` decision never reaches face verification.
- [ ] Reuse the same `session_id` twice → second request is denied.
- [ ] Try another employee's `session_id` → 403 on result, credentials and verify.
- [ ] Withdraw consent → remote FaceId is deleted from the Collection and local
      enrollment is disabled; attendance/payroll history remains.
- [ ] Delete/restart the client before the challenge finishes → no usable frame
      is left in cache.
- [ ] Confirm no raw frame is written to logs, DB or object storage.

## 4. Still BLOCKED

Real AWS credentials, Collection, IAM role and staging run were not available
to this session. The integration must not be called production-ready until the
checklist above is signed off by an operator.
