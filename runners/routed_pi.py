"""Harbor Pi agent that loads the tagged routed-harness policy."""

import io
import shlex
import shutil
import subprocess
import tarfile
import tempfile
from pathlib import Path
from typing import Annotated, override

from harbor.agents.installed.pi import Pi, PiOptions
from harbor.agents.options import Cli
from harbor.environments.base import BaseEnvironment
from harbor.models.agent.context import AgentContext
from pydantic import Field

POLICY_TAG = "plugin-policy-best"
POLICY_TARGET = "/opt/routed-harness/policy"
EXTENSION = f"{POLICY_TARGET}/extension.mjs"
REPO_ROOT = Path(__file__).resolve().parents[1]


class RoutedPiOptions(PiOptions):
    version: str | None = Field(
        default="1.8.0",
        description="Pi version to install. Graded runs pin 1.8.0.",
    )
    extension: Annotated[str | None, Cli("--extension")] = Field(
        default=EXTENSION,
        description="Pi extension that records routing decisions.",
    )


class RoutedPi(Pi):
    """Install Pi, upload the tagged policy, and load its extension."""

    options_model = RoutedPiOptions

    @override
    async def run(
        self,
        instruction: str,
        environment: BaseEnvironment,
        context: AgentContext,
    ) -> None:
        staged = stage_tagged_policy()
        target = shlex.quote(POLICY_TARGET)
        try:
            await self.exec_as_root(environment, command=f"mkdir -p {target}")
            await environment.upload_dir(staged, POLICY_TARGET)
            await self.exec_as_root(
                environment,
                command=f"chmod -R a+rX {target} && chmod a+rwx {target}",
            )
        finally:
            shutil.rmtree(staged.parent, ignore_errors=True)
        await super().run(instruction, environment, context)


def stage_tagged_policy() -> Path:
    """Extract policy/ from the freeze tag, without local decision logs."""
    archive = subprocess.check_output(
        ["git", "archive", POLICY_TAG, "policy"],
        cwd=REPO_ROOT,
    )
    root = Path(tempfile.mkdtemp(prefix="routed-policy-"))
    try:
        with tarfile.open(fileobj=io.BytesIO(archive), mode="r:*") as tar:
            tar.extractall(root, filter="data")
    except Exception:
        shutil.rmtree(root, ignore_errors=True)
        raise
    policy = root / "policy"
    if not (policy / "extension.mjs").is_file():
        shutil.rmtree(root, ignore_errors=True)
        raise FileNotFoundError(f"{POLICY_TAG} does not contain policy/extension.mjs")
    return policy
