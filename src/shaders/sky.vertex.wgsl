#include<sceneUboDeclaration>
#include<meshUboDeclaration>
attribute position : vec3<f32>;
varying direction : vec3<f32>;
@vertex
fn main(input : VertexInputs) -> FragmentInputs {
  vertexOutputs.direction = vertexInputs.position;
  vertexOutputs.position = scene.viewProjection * mesh.world * vec4<f32>(vertexInputs.position, 1.0);
}
