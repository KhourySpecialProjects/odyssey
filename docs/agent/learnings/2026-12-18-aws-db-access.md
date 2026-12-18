# How to reach the dev and prod databases

Date: 2026-10-22
Author: Jaylen Zeng
Status: validated

## What we learned

- Dev RDS sits in the default VPC with no standing bastion. Launch a temporary small EC2 with the RDS-pair security group plus `default` (SSM needs 443 egress) and an SSM instance profile, then `aws ssm start-session --document-name AWS-StartPortForwardingSessionToRemoteHost` to a local port. Terminate it after.
- Prod: ECS Exec doesn't work (the task role lacks `ssmmessages` permissions and `enableExecuteCommand` is off). The DB accepts 5432 only from the production-backend security group, so put the same SSM jumpbox in a private backend subnet with that SG. Prefer a snapshot copy, and get the supervisor's OK.
- Use a Postgres 18 client (prod runs PG 18; pg_dump 16 can't read it).

## Why it matters

The cutover rehearsals (ODY-602/603) and the encryption window (ODY-970) all needed this, and it isn't written down anywhere else.

## Evidence

Developers run `aws` with their own SSO profile; agents never use AWS credentials. Security group and subnet names are in the AWS console, left out here on purpose.
