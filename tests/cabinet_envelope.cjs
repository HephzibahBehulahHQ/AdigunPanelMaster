const assert=require('node:assert/strict');
const project=require('../frontend/bridge/cabinet-envelope.js');
function tree(name,width_mm,height_mm){
 return {width_mm,height_mm,surfaces:[{name,width_mm,height_mm,x_mm:0,y_mm:0,rotation_deg:0}]};
}
const plate=tree('MountingPanel_0',760,1160);
const door=tree('DoorFrontView_0',800,1200);
const trees=[plate,door,tree('DoorBackView_0',800,1200)];
const file='PanelMaster_1_800x1200x300_0_0.mwt';
const closed=project(trees,file,0),open=project(trees,file,90);
assert.deepEqual(closed.vertices.slice(-4),[[-400,-600,300],[400,-600,300],[400,600,300],[-400,600,300]]);
assert.equal(open.vertices.at(-3)[2],1100);
assert.equal(open.vertices.at(-4)[0],-400);
assert.equal(project(trees,file.replace('0_0.mwt','0_1.mwt'),90).vertices.at(-4)[0],400);
assert.equal(project(trees,'MetalCabinet_500x600.mwt'),null);
assert.equal(project(trees,file.replace('800','780')),null);
assert.equal(project(trees,file,181),null);
const double=[plate,...[0,1].flatMap(i=>['Front','Back'].map(side=>tree('Door'+side+'View_'+i,400,1200)))];
const two=project(double,'PanelMaster_2_800x1200x450_1_0.mwt',90);
assert.equal(two.vertices.at(-3)[2],850);
assert.equal(two.vertices.at(-8)[0],-400);
assert.equal(two.vertices.at(-4)[0],400);
console.log('PASS cabinet dimensions, single and double door pivots and stock exclusion');
const drawing={kind:'adigun-loaded-native-definition',tree_index:0,x_mm:20,y_mm:30,rotation_deg:90,
 width_mm:40,height_mm:80,original_width_mm:20,original_height_mm:80,origin_x_mm:2,origin_y_mm:3,
 points:[[1,0],[4,2]],lods:[{lines:[[0,1]]}]};
const reference=project(trees,file,0,[drawing]);
assert.equal(reference.projected,1);
assert.deepEqual(reference.lines.slice(closed.lines.length-8,closed.lines.length-6),[[23,-30,0],[25,-36,0]]);
assert.equal(reference.triangles.length,closed.triangles.length);
const operator=project(trees,file,90,[{...drawing,tree_index:1}]);
assert.deepEqual(operator.lines.at(-1),[-400,-36,725]);
assert.equal(project(trees,file,90,[{...drawing,original_width_mm:0}]).projected,0);
console.log('PASS native drawing plane, scale, rotation, origin and door hinge without mesh substitution');
